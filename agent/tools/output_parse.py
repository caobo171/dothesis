"""Parse SmartPLS/SPSS result tables into {table_kind, rows} for the F8 sanity layer.

Design decisions:
- Tools take a workspace FILE PATH, never bytes/base64 the model fills in. A model
  cannot hand over raw file content, and letting it try invites fabrication. The
  path is confined to the project workspace via `workspace_paths.resolve_data_path`
  (gap 1a) — an escaping path is refused before any read.
- We TRANSCRIBE the values the student's software already produced; we never compute
  a statistic here. Downstream, F8's `check_thresholds` only *compares* these numbers.
- Unreadable cells become `null`, never a guessed number.
"""
from __future__ import annotations

import io
import json
from pathlib import Path

from langchain_core.tools import tool

# Header-substring hints, most-specific first. The first kind whose hint appears in
# the joined header row wins. Ordering matters: "loading" would also match a header
# that merely mentions loadings inside another table, so we keep the discriminant/
# HTMT hints ahead of it.
_KIND_HINTS = {
    "htmt": ("htmt", "heterotrait"),
    "loadings": ("outer loading", "factor loading", "loading"),
    "fornell_larcker": ("fornell", "larcker"),
    "vif": ("vif",),
    "path_coeffs": ("path coefficient", "original sample", "t statistic"),
    "fit_indices": ("cfi", "rmsea", "tli", "srmr"),
    "ave": ("ave", "average variance"),
    "cr": ("composite reliability",),
}


def infer_table_kind(headers: list[str]) -> str:
    """Classify a results table by its header row so F8 knows which threshold set
    applies. Returns "unknown" when nothing matches (caller then asks the student)."""
    joined = " ".join(str(h).lower() for h in headers)
    for kind, hints in _KIND_HINTS.items():
        if any(h in joined for h in hints):
            return kind
    return "unknown"


def _load_bytes(file: str) -> bytes:
    """Read the file. `file` is an ALREADY-RESOLVED, workspace-confined path
    (the tool entry ran `resolve_data_path` first, gap 1a). Isolated as its own
    function so tests stub it and never touch disk."""
    return Path(file).read_bytes()


def _num(x):
    """Best-effort numeric parse. Accepts the comma decimal separator common in
    EU-locale SmartPLS exports. Anything non-numeric (a label, a blank, a dash)
    becomes None rather than a fabricated 0."""
    try:
        return float(str(x).replace(",", "."))
    except (ValueError, TypeError):
        return None


def _rows(headers: list[str], data: list[list]) -> list[dict]:
    """Shape a parsed grid into rows. A row-oriented table (one value per label,
    e.g. loadings/AVE/HTMT-as-pairs) yields {"item", "value"}; a matrix row (many
    numbers, e.g. a full HTMT/Fornell-Larcker matrix) keeps every value so nothing
    is silently dropped."""
    out = []
    for r in data:
        label = str(r[0]) if r else "?"
        nums = [_num(c) for c in r[1:]]
        present = [n for n in nums if n is not None]
        if len(present) <= 1:                       # row-oriented table
            out.append({"item": label, "value": present[0] if present else None})
        else:                                        # matrix row — keep all values
            out.append({"item": label, "values": nums})
    return out


_SMARTPLS_DOC = ("Parse a SmartPLS/SPSS HTML, .xlsx or plain-text (.txt) results export (a file in "
                 "the workspace) into {table_kind, rows}; a text report with several tables also "
                 "returns `tables`. Preferred over a screenshot when the student has the file. "
                 "Pass a workspace-relative path (e.g. 'uploads/export.xlsx').")
_OUTPUT_TABLE_DOC = ("Parse a SCREENSHOT (a workspace image file) of a SmartPLS/SPSS/AMOS results "
                     "table into {table_kind, rows}. Prefer parse_smartpls_export if the student "
                     "has the file. Never invents numbers; low-confidence parses ask to confirm. "
                     "Pass a workspace-relative path.")


def _resolve_or_error(file: str, root) -> tuple:
    """(resolved_path, None) or (None, fail-soft error JSON). Path confinement
    (gap 1a): an escape is refused BEFORE any file read or model hop, in the same
    fail-soft shape the parsers already use so the turn never crashes."""
    try:
        from agent.tools.workspace_paths import resolve_data_path, WorkspaceEscapeError  # noqa: PLC0415
        return str(resolve_data_path(file, root)), None
    except WorkspaceEscapeError:
        return None, json.dumps({"error": "path_outside_workspace — the file must live inside the "
                                 "project workspace; an escaping path is refused.",
                                 "hint": "pass a workspace-relative path like 'uploads/your_file.xlsx'."})
    except ValueError as e:
        return None, json.dumps({"error": f"couldn't parse export: {e}",
                                 "hint": "paste the values or upload a screenshot"})


def _parse_smartpls_impl(file: str, root) -> str:
    resolved, err = _resolve_or_error(file, root)
    if err:
        return err
    file = resolved
    name = (file or "").lower()
    try:
        content = _load_bytes(file)
        if not name.endswith((".xlsx", ".xls")) and b"<table" not in content[:200_000].lower():
            # Decision: a copied-out report (.txt, or an .html file that is really
            # plain text) went to pandas.read_html, which found no table and then
            # failed importing html5lib. The agent passed "install html5lib" on to
            # the student as "your file can't be read" — the cc16efc incident class.
            # SmartPLS text reports have their own regex parser; use it.
            return _parse_smartpls_text(content.decode("utf-8", errors="replace"))
        if name.endswith((".xlsx", ".xls")):
            import openpyxl  # noqa: PLC0415 — heavy, xlsx-only
            ws = openpyxl.load_workbook(io.BytesIO(content), data_only=True).active
            grid = [[c.value for c in row] for row in ws.iter_rows()]
        else:
            import pandas as pd  # noqa: PLC0415 — needs lxml for read_html
            df = pd.read_html(io.BytesIO(content))[0]
            grid = [list(df.columns)] + df.values.tolist()
        headers = [str(h) for h in grid[0]]
        return json.dumps({"table_kind": infer_table_kind(headers), "rows": _rows(headers, grid[1:])},
                          ensure_ascii=False)
    except Exception as e:
        # Fail soft: hand the agent a recovery hint instead of raising, so it can
        # ask the student for the values rather than crashing the turn.
        return json.dumps({"error": f"couldn't parse export: {e}",
                           "hint": "paste the values or upload a screenshot"}, ensure_ascii=False)


def _parse_smartpls_text(text: str) -> str:
    """A SmartPLS report saved as text → one {table_kind, rows} per table found.

    Rows use the {item, value} shape check_thresholds takes, so each table can be
    passed to it as is. When no known table is found the file is still readable:
    say so and point the agent at read_file, never at the student.
    """
    from orchestrator.tools.m4_parsers.smartpls import (  # noqa: PLC0415
        _SMARTPLS_EXTRACTORS, parse_smartpls)

    tables: list[dict] = []
    for step in _SMARTPLS_EXTRACTORS:
        parsed = parse_smartpls(text, step) or {}
        rows = parsed.get("table") or []
        if not rows:
            continue
        if step == "Outer Loadings":
            tables.append({"table_kind": "loadings",
                           "rows": [{"item": r["item"], "value": r["loading"],
                                     "construct": r.get("construct")} for r in rows]})
        elif step.startswith("Convergent Validity"):
            tables.append({"table_kind": "ave",
                           "rows": [{"item": r["construct"], "value": r.get("AVE")} for r in rows]})
            tables.append({"table_kind": "cr",
                           "rows": [{"item": r["construct"], "value": r.get("CR")} for r in rows]})
            tables.append({"table_kind": "cronbach_alpha",
                           "rows": [{"item": r["construct"], "value": r.get("alpha")} for r in rows]})
        elif step.startswith("Path Coefficients"):
            tables.append({"table_kind": "path_coeffs",
                           "rows": [{"item": r["path"], "value": r.get("beta"), "t": r.get("t"),
                                     "p": r.get("p")} for r in rows]})
        elif step.startswith("Discriminant Validity"):
            tables.append({"table_kind": "htmt",
                           "rows": [{"pair": f"{r['construct_a']}-{r['construct_b']}",
                                     "value": r.get("htmt")} for r in rows]})
    if not tables:
        return json.dumps({"format": "text", "tables": [],
                           "note": "the file is plain text but no SmartPLS table was recognised; "
                                   "read it with read_file and take the values from it"},
                          ensure_ascii=False)
    first = tables[0]
    return json.dumps({"format": "text", "table_kind": first["table_kind"], "rows": first["rows"],
                       "tables": tables}, ensure_ascii=False)


# --- Vision path (screenshot) --------------------------------------------
# Convenience path for when the student only has a screenshot. It goes through the
# REAL multimodal API (agent.multimodal): resolve_vision(spec) picks the per-provider
# image block-format + client for the ACTIVE model (Gemini sidecar / Claude brain /
# OpenAI-compatible vision model), so it is NOT hardwired to Gemini. Isolated behind
# _vision_read() — the single function tests stub — to keep the network/model boundary
# out of the test suite; parse_output_table wraps it fail-soft.
_VISION_PROMPT = ("Transcribe ONLY the visible results table into STRICT JSON "
                  '{"table_kind": "...", "rows": [{"item": "", "value": <number or null>}]}. '
                  "Do NOT invent numbers; mark unreadable cells null. No prose.")


def _vision_read(file: str) -> str:
    """Read a results-table image, provider-agnostically. `file` is the workspace path.

    resolve_vision(spec) picks the image block-format + client for the ACTIVE model
    (native Gemini sidecar, native Claude brain, or an OpenAI-compatible vision model
    on Ofox/OpenRouter) — so screenshot parsing no longer silently depends on a Google
    key when the brain is Claude. Isolated so tests stub it and never call a model."""
    from agent.model_factory import make_vision_capable_model, spec_from_env  # noqa: PLC0415
    from agent.multimodal import (  # noqa: PLC0415 (real API)
        Attachment, _flatten_content, build_user_message, resolve_vision,
    )
    spec = spec_from_env()
    res = resolve_vision(spec)
    att = Attachment.from_path(file)                       # `file` is already the path
    msg = build_user_message(_VISION_PROMPT, [att], res.provider, supports_vision=True)
    model = make_vision_capable_model(spec, use_sidecar=res.use_sidecar)
    return _flatten_content(getattr(model.invoke([msg]), "content", ""))


def _parse_output_table_impl(file: str, root) -> str:
    resolved, err = _resolve_or_error(file, root)
    if err:
        return err              # refuse BEFORE any _vision_read / model hop
    file = resolved
    try:
        raw = _vision_read(file)
    except Exception as e:
        # Fail-soft: a vision/model/key error must never crash the turn — hand the
        # student a clear fallback instead of an exception.
        return json.dumps({"error": f"vision parse failed: {e}",
                           "hint": "paste the values or upload the SmartPLS HTML export"})
    # Extract the JSON object the model was asked to emit. If there is none, the
    # model didn't find a table — surface that, don't fabricate a parse.
    s, e = raw.find("{"), raw.rfind("}")
    if s == -1 or e == -1:
        return json.dumps({"error": "couldn't read a table in that image",
                           "hint": "paste the values or upload the SmartPLS HTML export"})
    try:
        data = json.loads(raw[s:e + 1])
    except Exception:
        # Malformed JSON = low confidence: hand it back for confirmation, don't guess.
        return json.dumps({"needs_confirmation": True, "raw": raw[:300]})
    if not data.get("rows"):
        return json.dumps({"needs_confirmation": True, "parsed": data})
    return json.dumps(data, ensure_ascii=False)


def make_parse_tools(project_dir) -> list:
    """Build the results-parser tools bound to one project's workspace root
    (boundary hardening, gap 1a). Both parsers resolve their file path against
    `project_dir` and refuse escapes before any read or model call."""
    from pathlib import Path as _Path  # noqa: PLC0415
    _root = _Path(project_dir).resolve(strict=False)

    @tool
    def parse_smartpls_export(file: str) -> str:
        """Parse a SmartPLS/SPSS HTML or .xlsx results export in the workspace."""
        return _parse_smartpls_impl(file, _root)

    @tool
    def parse_output_table(file: str) -> str:
        """Parse a screenshot of a results table in the workspace."""
        return _parse_output_table_impl(file, _root)

    parse_smartpls_export.description = _SMARTPLS_DOC
    parse_output_table.description = _OUTPUT_TABLE_DOC
    return [parse_smartpls_export, parse_output_table]
