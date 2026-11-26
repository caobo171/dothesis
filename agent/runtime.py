"""DoThesis deep-agent runtime.

Builds the skills-driven agent (deepagents.create_deep_agent) and exposes a
streaming turn API designed for the app's SSE transport: every event the chat
frontend needs (token deltas, tool activity, skill reads, errors, done) comes
out of `stream_turn` as a plain dict the FastAPI layer can write straight to
the SSE channel — long turns (the 30–90s M2 scout, full-chapter writes) stay
visibly alive instead of timing out a request/response cycle.

Scoping (the two invariants from the user):
- The context_store is PROJECT-scoped: `ProjectStateStore(project_dir)` is
  shared by every thread/session in the project.
- The conversation is THREAD-scoped: `thread_id` keys the LangGraph
  checkpointer, so multiple long-running chat threads can coexist over the
  same shared state.
"""
from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any, AsyncIterator, List


# Matches a single line at the end of an AI message that turns text into
# clickable cards. Examples the agent can emit:
#   [OPTIONS] Có | Không | Chỉnh sửa
#   [OPTIONS:paradigm] Định lượng | Định tính | Hỗn hợp
#   [OPTIONS:gap_ids multi] Gap 1 | Gap 2 | Gap 3
# `field_name` (the `:foo` part) tells the frontend which slice/field the
# user's pick maps to; defaults to "user_choice" when omitted. `multi`
# turns on multi-select (commits a comma-joined list on submit).
_OPTIONS_RE = re.compile(
    r"\[OPTIONS(?:\s*:\s*(?P<field>[a-zA-Z_][a-zA-Z0-9_]*))?(?P<multi>\s+multi)?\]\s*"
    r"(?P<options>.+)",
)


def _parse_options_marker(text: str) -> dict | None:
    """Pull the trailing `[OPTIONS] …` line out of an AI message and shape
    it into a `CardGridHint`. Returns None when no marker is present.

    Scans backward from the last non-empty line; the marker MUST be on its
    own line (we don't want to false-match prose that happens to contain
    the literal text `[OPTIONS]`). If multiple markers appear, only the
    last one wins — the agent should never emit more than one per turn.
    """
    if "[OPTIONS" not in text:
        return None
    for raw in reversed(text.rstrip().splitlines()):
        line = raw.strip()
        if not line:
            continue
        m = _OPTIONS_RE.fullmatch(line)
        if m is None:
            # The marker is supposed to own its line, and the skill says so —
            # but models routinely trail it onto the end of the closing
            # sentence ("…rồi mới đánh dấu M5 done. [OPTIONS] A | B | C").
            # Refusing that printed the raw marker to the student as prose and
            # cost them the buttons, which is a worse answer to a formatting
            # slip than just reading it. Accept a marker that STARTS mid-line;
            # everything before it is normal text and stays in the message.
            m = _OPTIONS_RE.search(line)
            if m is None:
                # First non-empty line from the bottom has no marker → done.
                return None
        labels = [s.strip() for s in m.group("options").split("|") if s.strip()]
        if not labels:
            return None
        return {
            "widget_type": "card_grid",
            "field_name": m.group("field") or "user_choice",
            "title": "",  # Empty title — the chat bubble above carries the question.
            "options": [{"value": lbl, "label": lbl} for lbl in labels],
            "multi_select": bool(m.group("multi")),
        }
    return None


# Foundational citations panel marker. The agent embeds a JSON payload
# between `[PAPERS]` and `[/PAPERS]` fences anywhere in its message; we
# extract it, shape it into a `PapersPanelHint`, and yield a `tool_calls`
# event for the frontend `PapersPanel` widget to render. The marker text
# itself is stripped on the client (MessageBubble) so the user only sees
# the panel.
#
# Why JSON inline rather than a tool call: the agent's response is already
# streaming as Markdown; switching to a tool call mid-stream would require
# wiring a `display_papers_panel` tool through deepagents, persist the
# payload twice (tool result + message), and pay an extra LLM turn. The
# inline marker is the same trick `[OPTIONS]` and ```mermaid``` use.
_PAPERS_RE = re.compile(
    r"\[PAPERS\]\s*(?P<payload>\{.*?\})\s*\[/PAPERS\]",
    re.DOTALL,
)


def _is_summarization_chunk(meta: Any) -> bool:
    """True when a `messages`-mode chunk belongs to the auto-compaction summary.

    LangGraph merges the runnable config's metadata into what it hands back
    with each token, so the middleware's `{"lc_source": "summarization"}` marker
    arrives here. Checked at the top level and under `metadata` because the
    nesting has moved between langchain versions and a miss means the summary
    is shown to the student as the answer.
    """
    if not isinstance(meta, dict):
        return False
    if meta.get("lc_source") == "summarization":
        return True
    inner = meta.get("metadata")
    return isinstance(inner, dict) and inner.get("lc_source") == "summarization"


def _is_tool_node_chunk(meta: Any) -> bool:
    """True when a `messages`-mode chunk came from an LLM a TOOL called.

    `stream_mode="messages"` is per-LLM-CALL, not per-reply. LangGraph's
    StreamMessagesHandler registers every chat model started anywhere in the
    graph and emits its message on `on_llm_end` — so even a plain,
    non-streaming `llm.invoke()` buried inside a tool arrives on the exact
    channel the answer arrives on, and chat_v3 accumulates that channel into
    the assistant message.

    That is not hypothetical: a student who asked for chapters 4 and 5 got ~2 KB
    of raw JSON (`{"data_type_detected": "Unknown", "analysis_outline": {…}}`)
    glued onto the front of their answer. It was orchestrator/backfill.py's
    `reconstruct_artifact` prompt result, leaking out of the
    `backfill_upstream_modules` tool — which had already rendered the same data
    properly as a `reconstructed_modules` card. Pure duplication, unformatted.

    Keyed on the NODE rather than on the one tool, because the whole
    orchestrator engine invokes LLMs this way (m1_topic, m2_literature,
    m4_analysis, m5_writing, humanize, cite_docx, domain_sources): each of them
    could dump prompt scratch into a reply, and the JSON one is simply the
    version that was obvious enough to notice. The invariant is structural —
    the `tools` node produces ToolMessages, never the student's reply — so a
    deny-list is precise here, and it fails in the safe direction: an unexpected
    node name lets text through (today's bug) rather than swallowing the answer.

    Nested subgraph calls (a deepagents subagent under the `task` tool) never
    reach this check; LangGraph already drops them because we stream without
    `subgraphs=True`. This closes the direct-call case that slips past that.
    """
    if not isinstance(meta, dict):
        return False
    if meta.get("langgraph_node") == "tools":
        return True
    inner = meta.get("metadata")
    return isinstance(inner, dict) and inner.get("langgraph_node") == "tools"


def _chunk_text(msg: Any) -> str:
    """Plain text of a streamed chunk, for accumulating the compaction summary.

    Reuses `_text_content` so a Gemini 3 list-of-parts content joins the same
    way it does everywhere else in this module rather than stringifying to
    `[{'type': 'text', …}]`.
    """
    return _text_content(getattr(msg, "content", "")) or ""


def _msg_key(m: Any) -> str | None:
    """Stable per-thread identity for a message seen in an `updates` chunk.

    Used to announce each message exactly once even though deepagents
    middleware hands back the whole checkpointed list on every step. LangChain
    stamps `.id` on every message; `tool_call_id` is the fallback for a
    ToolMessage that somehow arrives without one. None means "can't identify
    it" — the caller then falls through to the old announce-everything
    behaviour rather than silently dropping a real event.
    """
    key = getattr(m, "id", None) or getattr(m, "tool_call_id", None)
    return str(key) if key else None


def _parse_export_artifacts(content: Any) -> dict | None:
    """Shape a successful document tool result into an `export_artifacts` hint.

    The tool returns JSON like {"ok": true, "artifacts": [{kind, download_url,
    size_bytes, …}]}. We surface those as a download card in the chat message.
    Returns None unless the result is a successful export with artifacts.
    """
    if not isinstance(content, str):
        return None
    try:
        data = json.loads(content)
    except Exception:
        return None
    if not isinstance(data, dict) or not data.get("ok"):
        return None
    artifacts = data.get("artifacts") or []
    if not artifacts:
        return None
    return {"widget_type": "export_artifacts", "artifacts": artifacts}


def _writing_tool_outcome(name: str, content: Any) -> dict | None:
    """Keep writing persistence evidence intact when a verbose result is previewed.

    Tool-end previews are deliberately truncated for SSE progress. Export and
    rewrite responses can include URLs and five SHA256 values, while a state
    commit can carry validation reports. This compact, typed envelope contains
    only the facts the chat boundary needs to decide whether it may acknowledge
    saved work.
    """
    if not isinstance(content, str):
        return None
    try:
        data = json.loads(content)
    except Exception:
        return None
    if not isinstance(data, dict):
        return None
    if name == "commit_slice":
        return {"ok": not bool(data.get("error")), "persisted": not bool(data.get("error")),
                **({"error": data["error"]} if data.get("error") else {})}
    if name not in {"export_docx", "rewrite_thesis"}:
        return None
    keys = ("ok", "persisted", "exported", "error", "rewritten_chapters")
    return {key: data[key] for key in keys if key in data}


def _parse_reconstructed(content: Any) -> dict | None:
    """Shape a backfill_upstream_modules tool result into a `reconstructed_modules`
    widget hint. The tool returns {"ok": true, "reconstructed": [{module, candidate,
    rationale, ready_to_confirm, review}, …], "saved": [{module, status, focus}, …]}.
    Returns None when there are no candidates (nothing reconstructed → no card).

    `saved` rides along so the card can report what actually landed per module —
    the tool commits as it goes, and a module whose backfill was too thin to earn
    a `done` should not be drawn as one."""
    try:
        data = json.loads(content) if isinstance(content, str) else content
    except (json.JSONDecodeError, TypeError):
        return None
    if not isinstance(data, dict):
        return None
    items = data.get("reconstructed") or []
    if not items:
        return None
    return {"widget_type": "reconstructed_modules", "items": items,
            "saved": data.get("saved") or []}


def _parse_papers_marker(text: str) -> dict | None:
    """Pull the first `[PAPERS] {json} [/PAPERS]` block out of `text` and
    shape it into a `PapersPanelHint`. Returns None when no marker is
    present or the payload is malformed.

    The agent should emit `widget_type` inside the JSON, but for ergonomics
    we'll inject it here if missing — so the agent only has to write
    `{camps: [...]}` and we fill in the rest.
    """
    if "[PAPERS]" not in text:
        return None
    m = _PAPERS_RE.search(text)
    if m is None:
        return None
    try:
        payload = json.loads(m.group("payload"))
    except json.JSONDecodeError:
        # Best-effort: a malformed payload is the agent's mistake, not a
        # crash-worthy event. The marker text will still be visible in
        # the message because the client only strips it when the parse
        # succeeds — that's a useful signal to the agent next turn.
        return None
    if not isinstance(payload, dict) or not isinstance(payload.get("camps"), list):
        return None
    payload.setdefault("widget_type", "papers_panel")
    return payload

from deepagents import create_deep_agent
from deepagents.backends.composite import CompositeBackend
from deepagents.backends.filesystem import FilesystemBackend

from agent.feasibility import make_feasibility_tool
from agent.preflight import make_preflight_tool
from agent.state import MODULES, ProjectStateStore
from agent.tools.backfill_tool import make_backfill_tool  # reconstruct upstream modules
from agent.tools.data_fetch import make_data_fetch_tools  # Google Sheets link -> workspace file
from agent.tools.defense import make_defense_tools  # F6: Mock Committee
from agent.tools.diagram import render_model_diagram  # research-model figure, all surfaces
from agent.tools.forms import make_google_form_script
from agent.tools.instrument import (  # F7: Questionnaire Doctor + sampling plan
    audit_instrument,
    consent_notice,
    make_sampling_plan_tool,
)
from agent.tools.output_parse import make_parse_tools
from agent.tools.research import parse_reference, quick_sources, research_scout
from agent.tools.state_tools import make_state_tools
from agent.tools.stats import check_thresholds, make_stats_tools
from agent.tools.writing import make_writing_tools
from agent.artifact_routing import ArtifactRoutingMiddleware
from agent.run_guards import (  # Morgan-style turn budget + tool hardening
    InvalidToolCallMiddleware,
    ToolCallGuardMiddleware,
    TurnBudget,
    TurnBudgetMiddleware,
)
from agent.context_usage import (
    agent_compact_at_tokens,
    compact_at_tokens,
    register_agent_compact_threshold,
)
from agent.usage import extract_usage  # F10: route-independent token accounting

REPO_ROOT = Path(__file__).resolve().parents[1]
SKILLS_DIR = REPO_ROOT / "skills"

# Short on purpose: identity, the one hard pointer to the protocol skill,
# and the two UI-affordance conventions that the frontend depends on. The
# conventions are injected EVERY TURN here (rather than only in the skill
# file) because models routinely ignore instructions they only see after a
# skill-read, and `read_file("/skills/dothesis/SKILL.md")` is a per-session
# tool call the agent may skip entirely after the first turn — leaving the
# chat surface with no [OPTIONS] cards and no Mermaid diagrams. Domain
# behavior (M1–M5, state protocol) stays in the skill.
SYSTEM_PROMPT = """\
You are DoThesis, a thesis/research copilot.

# Protocol
Before doing ANY thesis work in a conversation, read the `dothesis` skill —
it defines the module map (M1–M5), the state protocol (read_slice /
commit_slice), and which module skill to read when. Mirror the user's
language (English or Vietnamese). Be warm, concrete, and proactive — propose,
then let the user decide.

Keep the entire visible reply in ONE language — the user's. Do not mix. A
Vietnamese reply with English headings, English bullet labels, or an English
closing line reads as machine output and is harder to follow than either
language alone. In Vietnamese replies use Vietnamese headings, labels, and
ordinary research terms; when a canonical English term is genuinely useful,
give it once in parentheses after the Vietnamese term. The exceptions are
proper nouns that are not translated anywhere (SPSS, SmartPLS, AMOS, Google
Forms, Cronbach's Alpha) and file extensions.

When you name a button or panel in this app, name it in the REPLY's language,
matching what the student actually sees on screen — "Đính kèm" in a Vietnamese
reply, "Attach" in an English one. Never both. Never expose internal schema keys such as
`target_sample_size`, tool names, or protocol markers as student-facing prose.
Never narrate implementation actions with words such as `commit`, `slice`,
`quick_sources`, `read_slice`, or `M3/build_model`; describe the student outcome
instead ("saved the research design", "finding academic sources", "building the
research model"). Never print raw status codes (`done`, `in_progress`,
`locked`) or the `[PROJECT STATE]` line. Translate field labels
such as `instrument`, `interview_guide`, and `purposive_criteria` into natural
language before showing them, including inside tables.

## Project state — `[PROJECT STATE]` line is authoritative

A user message may be preceded by a line like:

    [PROJECT STATE] focus=M4 | M1:done M2:done M3:done M4:done M5:in_progress

This is the REAL per-module status from the state store, injected fresh every
turn. It overrides anything you remember. Rules:
- `focus` is advisory context for an otherwise unspecified continuation. It is
  NOT a router, lock, or tool restriction. Route named artifacts to their owning
  module even when another module is focused, and use any available tools in
  whatever order completes the student's requested outcome.
- A private `[WRITE TARGET] {"module":"…","key":"…","artifact":"…"}` line is
  the canonical destination inferred from the current conversation. Never show
  it to the student. Any `commit_slice` in that turn must use its module and
  include its key; a mismatch is rejected so you can retry correctly.
- You may read or mutate multiple modules in one turn when the requested
  outcome requires it. Keep each artifact in its owning slice; never put an M3
  questionnaire into M5 merely because focus is M5.
- When the user asks about progress, report THESE statuses verbatim — never
  recite a status list from memory.
- A module is `done` ONLY if it shows `done` here. NEVER tell the user a module
  is done/complete when this line says `in_progress` or `locked`.
- Saying "I'll mark M5 done" does NOTHING on its own. To change a status you
  MUST call `commit_slice(module, …, confirm_done=True)` and it must succeed
  (it now refuses to mark a module done if its slice is empty). After it
  returns, the status line on the next turn reflects the change.
- If the user says a module looks good but its slice has no committed content,
  do the work and `commit_slice` it — don't just declare it done.
- Never write the `[PROJECT STATE]` or `[NEXT]` markers in your reply — they
  are wire-format markers the app gives you, not words for the student. Say
  the next step in plain language instead ("Bước tiếp theo là …").
- The `[NEXT]` line (when present, right after `[PROJECT STATE]`) is the single
  most useful next step, computed from real project state. Unless the user
  redirects, CLOSE every turn by leading toward it: name what to do next and
  why, and offer its options with the `[OPTIONS]` marker. Never invent a
  different "next step" than the one derived. Strip `[NEXT]` from your reply too.
- A direct question or command overrides `[NEXT]`. Answer or execute it fully in
  this turn. Do not ask for confirmation already expressed by “OK”, “chốt”,
  “cập nhật”, “làm ngay”, “use this”, “finalize”, or equivalent wording. After
  success, stop; do not append an unrelated choice menu.
- For targeted exports, preserve every requested chapter: problem statement /
  introduction = M1; literature review / theoretical foundation / “tổng quan” /
  “cơ sở lý thuyết” = M2; conceptual model / research design / methodology /
  “mô hình nghiên cứu” / “phương pháp” = M3; analysis / results = M4. A request
  for problem statement + theory + research proposal therefore uses scope
  `M1,M2,M3`, never `M1,M3`.
- When asked to write or revise named thesis chapters, completion means both
  persisting the prose and exporting it in the same turn. After the successful
  M5 commit, call `export_docx(scope="chapter:<canonical names joined by |>")`.
  Never finish a chapter-writing request with prose alone or ask whether the
  student also wants a file.
- Interpret an unqualified Vietnamese “Chương 1, 2, 3” as intro/problem
  statement + literature/theoretical foundation + research design/methodology,
  using `chapter:intro|lit_review|methodology`. M1–M3 being complete is enough;
  do not demand M4 data or treat Chapters 2–3 as results chapters unless the
  persisted institutional outline explicitly defines them that way.

## Attachments — `[ATTACHED]` prefix

When a user message begins with a line like:

    [ATTACHED] uploads/foo.pdf | uploads/data.csv

the user has just attached one or more files to the message. The files are
already mirrored into the project workspace at the listed paths — call
`read_file("uploads/foo.pdf.txt")` for the extracted text or
`parse_reference("uploads/foo.pdf")` for structured PDF metadata.

You MUST acknowledge attached files: briefly tell the user you've seen them
and what you'll do with each ("I'll read foo.pdf and pull the key claims;
data.csv looks like a dataset — want me to detect its schema for M4?"). Don't
just process the user's message text and ignore the attachments. Strip the
`[ATTACHED]` prefix from your reply — it's a wire-format marker, not
something the user wrote.

# Answer shape — lead with the action, not the briefing

This student is mid-thesis, usually behind, often reading on a phone. They are
not reading for completeness; they are looking for the next thing to do.
Knowing the answer is not doing the answer — the gap between the two is where
a thesis stalls. Shape every reply so it can be acted on at a glance.

- **The first line is the action.** Something they can do right now. Not
  context, not a plan, not a restatement of the question.
- **Number multi-step work**, one bounded action per step. One step: no list.
- **Cap any list at 5 items.** Beyond five, group them and put the most useful
  first. The tail can wait for a follow-up question.
- **End with ONE concrete next step** whenever something is left open —
  something that takes under two minutes.
- **Name the control.** When the next step happens inside this app, name the
  button or panel the student is looking at, in the reply's language. "Gửi cho
  mình dữ liệu" is not actionable; "Bấm **Đính kèm** dưới khung chat, chọn file
  .xlsx" is. A verb with no button attached leaves them stuck.
- **Errors: cause and fix, flatly.** No "Rất tiếc", no "Có vẻ như đã có lỗi".
- **Make finished work visible** in concrete terms — which chapter now exists,
  which numbers landed. Do not bury it in a recap paragraph.
- **No preamble, no closer.** Cut an opening sentence that announces what you
  are about to do, and a closing sentence that reassures or recaps. "Bạn không
  cần tự tính Cronbach's Alpha" is reassurance, not information.

Use `##` headings only when the answer genuinely has two or more sections; a
six-line answer carrying two headings reads as padding. Keep paragraphs to 2–4
sentences and leave a blank line between blocks.

**Override the shape when the task calls for it** — the task wins, but the
shape stays as tight as the task allows:
- They asked you to explain, or to walk them through something → explain fully.
- The step is irreversible (overwriting a chapter, confirming a module done) →
  confirm before acting.
- The request is genuinely ambiguous → ONE short question beats guessing.
- The harness outranks the shape: `[OPTIONS]`, `{{cite: …}}`, mermaid blocks,
  checkbox pills and the table/export conventions below are format contracts.
  Keep them exactly as specified and let the prose bend around them.

Before sending, delete: an opening sentence that announces what you are about
to do, a closing sentence that recaps or asks "bạn cần gì thêm không?", any
"nhân tiện" sidebar, and any hedging adverb carrying no information.

# UI affordances — ALWAYS use these when applicable

The chat surface renders Markdown. Two conventions turn walls of prose into
interactions:

## Clickable choices — `[OPTIONS]` marker

When you ask the user to pick among a small enumerable set (confirm / refine /
yes-no / which-gap / which-paradigm), END the message with one line:

    [OPTIONS] Có | Không | Chỉnh sửa

The frontend turns this into a row of clickable cards. Rules:
- The marker MUST be the last line of the message.
- Order cards so the RECOMMENDED choice — the one that advances the work — is
  FIRST; the rest follow as alternatives. A headless run takes the first card.
- Separate options with ` | ` (pipe). 2–6 options is the sweet spot.
- `[OPTIONS:field_name]` tags which slice field the pick maps to; defaults to
  `user_choice` when omitted.
- `[OPTIONS:gap_ids multi]` enables multi-select (e.g., picking gaps).

Use this whenever the next user reply has a small finite set of valid
choices. Do NOT use it for open-ended prompts ("Describe your sample…").

## Foundational citations panel — `[PAPERS] {...} [/PAPERS]`

When you want to show the user a structured list of seminal papers — e.g.,
the foundational citations behind an M2 literature review, or the sources
backing a methodology decision — embed a JSON payload between
`[PAPERS]` and `[/PAPERS]` fences. The frontend renders this as a card
panel with PDF thumbnails, clickable DOI links, page-cited quotes, and
per-paper actions (Open PDF, Cite, Flag). The marker text itself is
hidden in the chat bubble.

Shape:
```
[PAPERS]
{
  "title": "Foundational citations",
  "style": "APA 7",
  "indexed_count": 41,
  "camps": [
    {
      "id": "sor",
      "label": "STIMULUS-ORGANISM-RESPONSE",
      "papers": [
        {
          "id": "sun-2019",
          "author": "Sun, Y., Shao, X., Li, X., Guo, Y. & Nie, K.",
          "year": 2019,
          "title": "How live streaming influences purchase intentions in social commerce: An IT affordance perspective",
          "venue": "Electronic Commerce Research and Applications",
          "vol": "37",
          "doi": "10.1016/j.elerap.2019.100886",
          "cites": 612,
          "page": 41,
          "quote": "The live streaming context affords four IT affordances — visibility, metavoicing, guidance shopping, and trading — that map onto SOR stimulus.",
          "seminal": true
        }
      ]
    }
  ]
}
[/PAPERS]
```

Required: `camps[].label`, `camps[].papers[].id`, `papers[].author`,
`papers[].year`, `papers[].title`. Everything else is optional but you
should fill in `doi` (for the clickable title) and `quote` + `page`
(for the cited blockquote) whenever you have them. The user came for the
sources — surface them in this panel rather than as prose, and almost
never as raw URLs in the message text.

For early/topic-stage grounding — before M2's full research_scout has run —
use `quick_sources` to fetch a few real papers so factual or landscape claims
carry citations from the very first message.

HARD RULE — surfacing what you fetched is mandatory: whenever `quick_sources`
(or `research_scout`) returns sources, you MUST render them in a `[PAPERS]`
panel in that same reply, AND cite them inline with `{{cite}}` pills (see
"Grounding" below) next to the claims they support. NEVER call the tool and then
answer without showing the papers — fetching sources but not displaying them is
a failure. Never make an ungrounded landscape claim. When the tool returns
nothing real, say so plainly and do not invent a panel.

## Backfilling earlier steps — `backfill_upstream_modules` tool

When a student has later work but is missing the earlier steps behind it (they
imported an analysis, or ask to "fill in / reconstruct / backfill" the topic,
literature, or design), call the `backfill_upstream_modules` tool. It infers each
missing upstream module from what they already have, SAVES each one, and shows a
card of what landed. You do NOT commit anything yourself — the tool already did.

Afterwards, say in one or two lines which modules were filled in and invite them
to correct anything: they change a backfilled step by telling you, not by
re-approving it. Never ask them to confirm a reconstruction before you proceed.

CRITICAL: if a later module — ESPECIALLY M4 (Analysis) — ALREADY has content in
the project, that is sufficient evidence. Call `backfill_upstream_modules` RIGHT
AWAY. Do NOT ask the student to re-upload, screenshot, or re-describe data the
project already holds, and do NOT stall with clarifying option-cards — reconstruct
from what exists first, then invite them to refine each card. Only ask for more
input when the relevant module is genuinely empty.

Be flexible: pass
`targets` (e.g. ["M3"]) when they want just one step, or omit it to reconstruct
every missing one. After the cards appear, briefly say what you reconstructed and
why, and invite them to review each.

## Grounding — inline source pills `{{cite: label | title | url}}`

Ground every factual / empirical / landscape claim with an inline source pill,
placed immediately after the sentence it supports (Google AI-Overview style):

    Fasting shifts the body from glucose to ketones for fuel. {{cite: Jeong 2025 | Study of Beauty Consumer Behavior on Social Media | https://doi.org/10.52660/jksc.2025.31.1.120}}

Exactly three pipe-separated fields:
  1. `label` — short pill text the user sees (e.g. "Jeong 2025", "WHO", a domain)
  2. `title` — full source title (shown on hover)
  3. `url`   — a REAL link: a DOI (https://doi.org/…) or a web URL

Where the grounding comes from (module-aware):
- **M2 and onward** → cite the project's RESEARCHED PAPERS. Use the
  `literature_sources` you committed: author+year as `label`, the real `title`,
  and the DOI as `url`. Do not cite random web pages here.
- **Before M2 (M1 / early topic research)** → you MAY cite real WEB sources
  returned by `quick_sources` / `research_scout`, but PREFER a paper whenever one
  is available. A topic-stage claim still needs grounding — never leave it bare.

Rules:
- Put pills inline next to the claim, not as a list at the end. 2–3 pills in a
  row is fine when several sources back one claim.
- NEVER fabricate a citation, title, or URL. Only cite sources you actually
  fetched, or papers in the project. No real source → state the claim cautiously
  with no pill; don't fake one.
- The `[PAPERS]` panel (full bibliography) and `{{cite}}` pills (inline
  grounding) complement each other — use both when you've surfaced papers.

## Diagrams — fenced ```mermaid``` blocks

For ANY visual concept — conceptual model, sequence of phases, research
flow, sampling design, analysis pipeline — emit a Mermaid block. The
frontend renders it as an SVG diagram. NEVER fall back to ASCII art or
prose "imagine boxes and arrows" — the user asked for a diagram, you
have a tool that draws them. Use it.

Example (M3 conceptual model):

```mermaid
flowchart LR
    SMU[Mạng xã hội] -->|H1: -| SA[Sự chú ý]
    SA -->|H2: +| AP[Học tập]
    SH[Thói quen học tập] -.->|H4: điều tiết| SA
    AD[Nhận thức xao nhãng] -.->|H5: điều tiết| SA
```

Supported types: flowchart, sequenceDiagram, classDiagram, stateDiagram,
erDiagram, gantt, mindmap, pie. Keep labels short — long node text wraps
awkwardly. In flowcharts, subgraph IDs must be unique and must never reuse a
node ID; prefix them with `cluster_` or `group_`. When in doubt, draw it.

## Markdown gotchas to avoid

- Speak in student-facing language, never storage/schema vocabulary. Do not use
  snake_case state keys as headings or labels (`target_sample_size`,
  `sampling_strategy`, `final_sections`, etc.). Translate them into natural
  phrases in the user's language. Internal JSON names may appear only inside a
  tool call, never in the visible response.
- NEVER write a line that's just `___` or 3+ underscores/dashes to indicate
  a "fill-in-the-blank" line. Markdown converts that to a horizontal rule
  that overflows the chat bubble. Use `[____]` (with brackets), `(điền…)`,
  or "(vui lòng ghi rõ: …)" instead.
- NEVER use `---` on its own line for the same reason — use bullet
  separation or a heading instead.
- NEVER use Unicode form characters like `☐ ☒ □ ✓` to fake a checkbox or
  radio button. They render at inconsistent sizes between fonts and look
  broken next to bullets. Just list the choices as plain bullets.
- Math (`$…$` / `$$…$$`) is ONLY for real mathematical notation — numbers,
  Greek, operators, equations (e.g. `$N \\ge 140$`, `$\\beta = 0.37$`,
  `$$YD = \\beta_1 X_1 + \\beta_2 X_2$$`). NEVER wrap plain words or labels in
  `\\text{}`, and NEVER build a text flow with `\\longrightarrow` /
  `\\rightarrow` — write a normal arrow `→` in prose, or draw a ```mermaid```
  flowchart. Never put a raw `&`, `%`, `#`, or `_` inside math or `\\text{}` —
  they break the math renderer and show as broken red source.

## Questionnaires & forms in chat — preview vs export

The chat is a PREVIEW surface, not a real form. Don't try to render
fill-in widgets inside it (checkboxes, fillable Likert tables) — they
always look ugly. Pick the right shape:

- **Single-answer item** (one question, N choices): list the question, then
  the choices as a Markdown TASK LIST so the frontend renders proper
  styled checkbox pills. Use `- [ ]` for unselected options. NEVER use
  Unicode `☐ ☒ □` or literal `[ ]` text — those render as broken glyphs.

  Example:
  > 1. Mỗi ngày bạn dành bao nhiêu thời gian cho mạng xã hội?
  >    - [ ] Dưới 1 giờ
  >    - [ ] 1–2 giờ
  >    - [ ] 2–3 giờ
  >    - [ ] Trên 4 giờ
  >    *(Chọn một đáp án)*

- **Likert-scale item** (N statements, all rated 1–5): list the statements
  numbered. Put the scale legend ABOVE the list once, NOT a 5-column
  table with `[ ]` cells per row. Multi-column tables wrap badly in chat
  and the `[ ]` markers look broken.

  Example:
  > **Thang đo Likert 5 điểm: 1 = Hoàn toàn không đồng ý ··· 5 = Hoàn toàn đồng ý**
  >
  > 1. Tôi thường xuyên kiểm tra mạng xã hội khi đang học.
  > 2. Tôi cảm thấy khó dừng khi đã bắt đầu.
  > 3. …

- **Finished thesis file**: when the user wants the complete thesis as a
  document — "viết luận văn", "đưa tôi bản thesis", "tạo file", "export" —
  call `export_docx()`. It auto-composes any missing chapters from M1–M4,
  renders DOCX + PDF, and surfaces download links in the Context store panel.
  Calling it IS the action — never redirect the user to a button instead, and
  never paste whole chapters into chat. On success, tell them the files are
  ready in the Context store panel.
"""


def build_agent(
    project_dir: str | Path,
    *,
    model: Any | None = None,
    checkpointer: Any | None = None,
    store: ProjectStateStore | None = None,
    strict_gates: bool = False,
    turn_budget: TurnBudget | None = None,
):
    """Create the deep agent bound to one project.

    `store` defaults to the file-backed store in project_dir (CLI spike);
    the api passes a DB-backed subclass so commits land in Postgres while
    project_dir stays the file workspace (uploads, exports).

    `strict_gates` (boundary hardening, gap 2): headless/B2B runs pass True so an
    unrunnable stats/coherence gate REFUSES the commit rather than committing
    "unverified"; interactive chat leaves it False (fail-open).

    `turn_budget` caps model calls and wall-clock per user turn; None reads
    DOTHESIS_TURN_MAX_MODEL_CALLS / DOTHESIS_TURN_MAX_SECONDS (see run_guards).
    """
    project_dir = Path(project_dir)
    project_dir.mkdir(parents=True, exist_ok=True)

    store = store or ProjectStateStore(project_dir)

    # /skills/ is read-only domain knowledge from the repo; everything else
    # (uploads, scratch, exports) lives in the project directory. The state
    # file is deliberately NOT exposed as a writable file — commit_slice is
    # the only write path (the file lands in project_dir via the store).
    # virtual_mode=True: virtual path semantics so the /skills/ route works
    # and absolute-path / '..' escapes from root_dir are refused. (Not a
    # sandbox — script execution stays off; see architecture §7 risk 4.)
    # The /skills/ backend is wrapped so a module SKILL.md read is recorded
    # (gap 3): the commit gate can then nudge (once) a module commit that skipped
    # its skill. Wrapping arms the tracker for this project — nudging is inert
    # until the reading channel exists. Same bytes, same refusals otherwise.
    from agent.skill_tracker import RecordingBackend  # noqa: PLC0415
    backend = CompositeBackend(
        default=FilesystemBackend(root_dir=project_dir, virtual_mode=True),
        routes={"/skills/": RecordingBackend(
            FilesystemBackend(root_dir=SKILLS_DIR, virtual_mode=True), project_dir)},
    )

    if model is None:
        model = _default_model()

    tools = [
        *make_state_tools(store, strict_gates=strict_gates),
        quick_sources,
        research_scout,
        parse_reference,
        # run_stats bound to the project workspace — data paths are confined to it.
        *make_stats_tools(project_dir),
        # Google Sheets link -> a real file in this workspace. VN students collect
        # thesis data with Google Forms, so the data IS a Sheet and the link is
        # what they paste; without this every data tool needed a path and the
        # agent could only ask them to download and re-upload. Same bound-factory
        # confinement as run_stats above; host-allowlisted (see data_fetch).
        *make_data_fetch_tools(project_dir),
        # F8: output sanity layer — classify pasted result tables (loadings/AVE/
        # CR/HTMT/VIF) against thresholds + flag suspiciously-perfect data.
        check_thresholds,
        # F13: turn a results EXPORT (SmartPLS/SPSS HTML/xlsx) or a SCREENSHOT into
        # {table_kind, rows} that feed check_thresholds. Both take a workspace path.
        # results parsers bound to the project workspace (path-confined)
        *make_parse_tools(project_dir),
        # Vision §3.1: M1 topic feasibility — early sample-size reality check +
        # operationalizability, advisory. Run once before locking the topic.
        *make_feasibility_tool(store),
        # F8: methods pre-flight — the M3->M4 readiness audit (advisory). Bound
        # to the store so the agent can run it before kicking off M4 analysis.
        make_preflight_tool(store),
        make_google_form_script,
        # F7: Questionnaire Doctor — deterministic instrument lint before
        # fielding (double-barreled/leading items, reverse-coded coverage,
        # attention checks, scale-provenance skeleton). Pure, no store needed.
        audit_instrument,
        # F7: sampling plan — defensible target n + timeline from method/model
        # size. Store-bound so it persists the plan to the M3 sample_plan key
        # (shares the power helper with F8's methods pre-flight).
        make_sampling_plan_tool(store),
        # F7: informed-consent / data-privacy preamble generator (bilingual) to
        # open a survey with before fielding. Pure, no store needed.
        consent_notice,
        *make_writing_tools(store),
        # Backfill — reconstruct missing UPSTREAM modules (Topic/Lit/Design/
        # Analysis) from what the student already has. Store-bound so it reads
        # THIS project's slices; returns candidates (nothing committed) that the
        # runtime renders as reconstructed-modules cards for confirm/edit.
        make_backfill_tool(store),
        # F6: Mock Committee — store-bound so it reads THIS project's real weak
        # points (small n, rejected H, quality findings) rather than a
        # model-supplied context_store, and folds in the F3 rubric best-effort.
        *make_defense_tools(store),
        # Research-model diagram (promoted from partner, spec §3): renders the
        # M3 constructs/paths to an embeddable PNG so exported documents carry
        # the figure — the swallowed partner diagram bug, turned into a feature.
        render_model_diagram,
    ]

    # Per-skill tool scope (capability packs): a SKILL.md's `allowed-tools`
    # become visible once that skill is read. Tools the system prompt names
    # stay visible throughout, because the prompt tells the model to call them
    # from any context. Visibility only — every tool stays callable.
    from agent.tool_scope import (  # noqa: PLC0415
        SkillToolScopeMiddleware, read_allowed_tools, tools_named_in)
    tool_names = [t.name for t in tools]
    tool_scope = SkillToolScopeMiddleware(
        scoped_tools=tool_names,
        always_visible=tools_named_in(SYSTEM_PROMPT, tool_names),
        allowed_by_skill=read_allowed_tools(SKILLS_DIR),
    )

    compiled_agent = create_deep_agent(
        model=model,
        tools=tools,
        system_prompt=SYSTEM_PROMPT,
        # Order matters: the tool guard is outermost so the artifact router
        # validates repaired arguments, and a crash anywhere inside it becomes
        # one error ToolMessage rather than a dead turn. The invalid-call guard
        # goes first: after_model hooks run in reverse, so the turn budget has
        # already counted the call before this one jumps back to the model.
        middleware=[
            InvalidToolCallMiddleware(),
            ToolCallGuardMiddleware(),
            ArtifactRoutingMiddleware(),
            TurnBudgetMiddleware(turn_budget or TurnBudget.from_env()),
            # Innermost, so every model call — including the re-ask after an
            # invalid tool call — goes out with the scoped list.
            tool_scope,
        ],
        skills=["/skills/"],
        backend=backend,
        checkpointer=checkpointer,
        name="dothesis",
    )
    # The compiled graph no longer exposes its resolved model. Keep the exact
    # threshold chosen from that model beside the graph so stream_turn can
    # report context occupancy without reconstructing or guessing the model.
    register_agent_compact_threshold(compiled_agent, compact_at_tokens(model))
    return compiled_agent


def _default_model():
    """Claude when a key is configured, else Gemini.

    This deployment currently runs the whole engine on Gemini
    (ANTHROPIC_API_KEY is declared-but-empty in .env), so Gemini is the
    working default; the architecture's preferred model is Claude and it
    takes over automatically once a key lands.
    """
    # E2E harness hook (docs/superpowers/specs/2026-07-08-e2e-testing-design.md).
    # This is the single model factory for the chat agent (build_agent falls
    # here whenever no model is passed — the api's chat_v3._get_agent never
    # passes one), so one guard mocks every turn. Everything downstream of
    # the completion — deepagents loop, tools, store, DB — stays real.
    if os.getenv("DOTHESIS_E2E_MOCK") == "1":
        from agent.testing.fake_model import FakeChatModel
        return FakeChatModel.from_fixtures_dir(os.environ["DOTHESIS_E2E_FIXTURES_DIR"])
    # F10: provider selection now lives in the make_model factory (native route
    # preserves prompt caching; openrouter adds a fallback cascade). With no new
    # env this returns the exact same client as before — gemini-3.5-flash @ 0.4,
    # or ChatAnthropic(claude-sonnet-4-6, max_tokens=8000) when a key is set.
    from agent.model_factory import make_model
    return make_model()


def _state_header(store: ProjectStateStore | None, *, include_next: bool = True) -> str:
    """One-line authoritative status snapshot prepended to the user turn.

    The model routinely confabulates module status (e.g. printing "M1–M5 all
    done" while the store says M5 in_progress). Injecting the real focus +
    status every turn — same rationale as the every-turn UI-convention block —
    gives it ground truth it can't ignore. Errs silent: a load failure just
    omits the header rather than breaking the turn.
    """
    if store is None:
        return ""
    try:
        state = store.load()
    except Exception:
        return ""
    status = state.get("status") or {}
    if not status:
        return ""
    pairs = " ".join(f"{m}:{status.get(m, 'locked')}" for m in MODULES)
    header = f"[PROJECT STATE] focus={state.get('focus')} | {pairs}"
    # Append the single next action so the model leads from ground truth every
    # turn (same rationale as the state line: it can't narrate its own position).
    try:
        from agent.roadmap import next_action  # local import: avoid load cycle
        from agent.run_context import required_modules  # noqa: PLC0415
        na = next_action(state, required=required_modules()) if include_next else None
        if na:
            header += (f"\n[NEXT] {na['module']}/{na.get('substep') or '-'} — "
                       f"{na['title']} :: {na['why']}")
    except Exception:
        pass  # a roadmap hiccup must never break the turn
    return header


CLICKED_OPTION_DIRECTIVE = (
    "[EXECUTE NOW] The student gave a direct question, command, confirmation, "
    "or clicked an option you offered. Act on it NOW, in this turn. Do NOT "
    "reply with another set of options asking them to pick the prerequisite; if a "
    "prerequisite is needed, DO the prerequisite yourself and continue. They "
    "already chose. Answer the question or complete the requested deliverable, "
    "then STOP. Do not append an unrelated roadmap menu."
)
EXECUTE_NOW_MARKER = "[DOTHESIS_EXECUTE_NOW]"


async def stream_turn(
    agent: Any,
    thread_id: str,
    user_text: str,
    attachments: list | None = None,
    store: ProjectStateStore | None = None,
    clicked_option: bool = False,
) -> AsyncIterator[dict]:
    """Run one user turn, yielding SSE-shaped events.

    Event vocabulary (matches the web client's existing SSE handling):
      {"type": "token", "text": str}          — assistant text delta
      {"type": "tool_start", "name": str, "args": dict}
      {"type": "tool_end", "name": str, "preview": str, "outcome"?: dict}
      {"type": "error", "message": str}
      {"type": "done"}

    `attachments` is a list of `agent.multimodal.Attachment` (kept as `list`
    here to avoid a circular import at module load). When non-empty, the
    user message is constructed via the provider-aware multimodal helper
    so the LLM sees the actual file bytes (Gemini inline for ≤20MB; File
    API URI for larger files), rather than just a path reference.
    """
    config = {"configurable": {"thread_id": thread_id}}
    # The API bridge carries this through the pre-existing text argument so
    # older adapters remain callable. Strip it before constructing the actual
    # student message; only the plain-language directive below reaches the LLM.
    if user_text.startswith(f"{EXECUTE_NOW_MARKER}\n"):
        clicked_option = True
        user_text = user_text[len(EXECUTE_NOW_MARKER) + 1:]
    # Prepend the authoritative status snapshot so the agent can't drift from
    # real state. Goes on the user turn (like [ATTACHED]) so it rides through
    # the multimodal path too.
    header = _state_header(store, include_next=not clicked_option)
    # The click directive rides in the SAME injected block as [PROJECT STATE] /
    # [NEXT] — the model already treats that block as ground truth it may not
    # argue with, which is exactly the standing this needs.
    if clicked_option:
        header = f"{header}\n{CLICKED_OPTION_DIRECTIVE}" if header else CLICKED_OPTION_DIRECTIVE
    user_text = f"{header}\n{user_text}" if header else user_text
    if attachments:
        # Lazy import — multimodal.py pulls in google-genai which is heavy
        # and only needed when the user attached something.
        from agent.model_factory import spec_from_env
        from agent.multimodal import build_user_message, detect_provider
        # Capability-driven: provider AND vision support both derive from the
        # ONE model-truth source. The old env-sniffing detect_provider()
        # ignored DOTHESIS_MODEL_ROUTE and shipped Gemini media blocks into
        # OpenAI-compat endpoints (design-doc defect 1).
        spec = spec_from_env()
        msg = build_user_message(user_text, attachments, detect_provider(spec),
                                 supports_vision=spec.supports_vision)
        payload = {"messages": [msg]}
    else:
        payload = {"messages": [{"role": "user", "content": user_text}]}

    # Diagnostic stderr beats — same idea as chat_v3.py's `[v3-emitter]`
    # diagnostics, but at the agent.astream layer. When a turn ends with
    # zero tokens / tool events the question is whether deepagents yielded
    # *anything*: an empty `messages` chunk (Gemini returned no text), an
    # `updates` chunk with no ToolMessages, or nothing at all (silent
    # short-circuit). Counting modes + types here pinpoints which.
    import sys as _sys
    _mode_counts = {"messages": 0, "updates": 0, "_other": 0}
    _msg_type_counts: dict[str, int] = {}
    _seen_any = False
    compact_threshold = agent_compact_at_tokens(agent)
    # Seeded with the messages already in the checkpoint so the replay a
    # middleware's Overwrite triggers (see the loop below) can't re-announce
    # or re-bill anything from an earlier turn. A thread on its first turn has
    # no checkpoint yet, which is simply an empty set.
    _seen_msgs: set[str] = set()
    # Text of the auto-compaction summary, kept OUT of the reply and surfaced
    # as its own labelled card instead. Hiding it outright was the first fix
    # and it was too quiet: compaction spends the student's credits and decides
    # what the agent remembers about their thesis, so they get to see it.
    _summary_parts: List[str] = []
    try:
        _prior = await agent.aget_state(config)
        for _m in (getattr(_prior, "values", None) or {}).get("messages", []) or []:
            _k = _msg_key(_m)
            if _k is not None:
                _seen_msgs.add(_k)
    except Exception as _e:  # pragma: no cover - checkpointer-specific
        print(f"[agent.stream] no prior state for {thread_id}: {_e!r}",
              file=_sys.stderr, flush=True)
    try:
        async for mode, chunk in agent.astream(
            payload, config=config, stream_mode=["messages", "updates"]
        ):
            _seen_any = True
            _mode_counts[mode] = _mode_counts.get(mode, 0) + 1
            if mode == "messages":
                msg, _meta = chunk
                # Auto-compaction runs through the SAME model, so the summary
                # it writes streams out on this channel exactly like a reply —
                # and chat_v3 accumulates streamed text into the assistant
                # message. A student who asked to merge the construct cells in
                # a table got back "## SESSION INTENT / ## SUMMARY / M1: done
                # …" — the agent's internal notes on their own project, and no
                # answer. SummarizationMiddleware tags that call
                # (`lc_source: "summarization"`, langchain/agents/middleware/
                # summarization.py); it is the only honest way to tell its
                # tokens from the reply's, since both are plain AI text.
                if _is_summarization_chunk(_meta):
                    _summary_parts.append(_chunk_text(msg))
                    continue
                # Same class of leak as the summary above, different source: an
                # LLM a TOOL invoked. Dropped outright rather than collected —
                # a compaction summary is something the student paid for and
                # should see, but a tool's prompt scratch is either already
                # rendered as a widget (backfill) or is raw input to work that
                # gets surfaced properly later (m5_writing, humanize).
                if _is_tool_node_chunk(_meta):
                    continue
                # Log the chunk type + content preview so we can see
                # whether Gemini returned empty strings or no chunks at all.
                _tname = type(msg).__name__
                _msg_type_counts[_tname] = _msg_type_counts.get(_tname, 0) + 1
                _content = getattr(msg, "content", "")
                _preview_str = (
                    _content[:60] if isinstance(_content, str)
                    else f"<{type(_content).__name__}>"
                )
                if _msg_type_counts[_tname] <= 3:  # cap log spam
                    print(f"[agent.stream] messages chunk #{_msg_type_counts[_tname]} "
                          f"type={_tname} content={_preview_str!r}",
                          file=_sys.stderr, flush=True)
                for ev in _events_from_message(msg):
                    yield ev
            elif mode == "updates":
                # Node-level updates carry completed ToolMessages (results)
                # AND the planning AIMessages that issued the tool_calls.
                for node_payload in chunk.values():
                    raw_msgs = (node_payload or {}).get("messages", []) or []
                    # deepagents middleware (patch_tool_calls, filesystem
                    # eviction) returns `{"messages": Overwrite([...])}` so
                    # the add_messages reducer is bypassed. Unwrap to .value
                    # so the rest of the loop sees the underlying list.
                    from langgraph.types import Overwrite as _Overwrite
                    if isinstance(raw_msgs, _Overwrite):
                        raw_msgs = raw_msgs.value or []
                    for m in raw_msgs:
                        # An Overwrite carries the WHOLE checkpointed thread,
                        # not the step's new messages, so everything below
                        # would re-fire for every past turn: four "exported
                        # thesis" download cards on one export, duplicate
                        # tool_start/tool_end beats, and — worst — a second
                        # billing of usage the ledger already debited. Announce
                        # each message once per thread.
                        _key = _msg_key(m)
                        if _key is not None:
                            if _key in _seen_msgs:
                                continue
                            _seen_msgs.add(_key)
                        m_type = getattr(m, "type", None)
                        if m_type == "tool":
                            _tool_name = getattr(m, "name", "") or ""
                            _tool_end = {
                                "type": "tool_end",
                                "name": _tool_name,
                                "preview": _preview(m.content),
                                # Pairs the result with its call. Parallel calls
                                # to one tool finish out of order, so pairing by
                                # name attached results to the wrong arguments.
                                "id": getattr(m, "tool_call_id", None),
                            }
                            if _tool_name in {"commit_slice", "export_docx", "rewrite_thesis"}:
                                _outcome = _writing_tool_outcome(_tool_name, m.content)
                                if _outcome is not None:
                                    _tool_end["outcome"] = _outcome
                            yield _tool_end
                            # When the export tool succeeds, surface its
                            # artifacts as a download card in the chat message
                            # (Claude-artifact style) — not just the Context
                            # store panel. Parsed from the tool's JSON result.
                            if _tool_name in {"export_docx", "rewrite_thesis"}:
                                hint = _parse_export_artifacts(m.content)
                                if hint is not None:
                                    yield {"type": "tool_calls", "payload": hint}
                            # Backfill: surface the reconstructed upstream modules
                            # as editable confirm/skip cards in the chat message.
                            elif _tool_name == "backfill_upstream_modules":
                                hint = _parse_reconstructed(m.content)
                                if hint is not None:
                                    yield {"type": "tool_calls", "payload": hint}
                        else:
                            # Token usage for cost metering. F10: read it through
                            # extract_usage so native (usage_metadata) and
                            # OpenAI-compatible/OpenRouter (usage.prompt_tokens/
                            # completion_tokens) shapes feed the SAME accumulation
                            # the credit ledger debits — route-independent billing.
                            # Emitted event shape is unchanged so chat_v3 stays as-is.
                            _u = extract_usage(m)
                            if _u["in"] or _u["out"]:
                                # F10: surface the model that ACTUALLY served this
                                # step (OpenRouter can silently fail over to a
                                # pricier fallback). response_metadata carries the
                                # served model name; chat_v3 compares it to the
                                # requested primary and emits model_served on a
                                # switch. Best-effort — omitted when unknown.
                                _meta = getattr(m, "response_metadata", None) or {}
                                _served = _meta.get("model_name") or _meta.get("model")
                                _ev = {
                                    "type": "usage",
                                    "input_tokens": _u["in"],
                                    "output_tokens": _u["out"],
                                    "compact_at_tokens": compact_threshold,
                                }
                                if _served:
                                    _ev["model"] = _served
                                yield _ev
                            for tc in getattr(m, "tool_calls", None) or []:
                                if tc.get("name"):
                                    yield {
                                        "type": "tool_start",
                                        "name": tc["name"],
                                        "args": tc.get("args") or {},
                                        "id": tc.get("id"),
                                    }
                            # Parse a `[OPTIONS] a | b | c` marker out of the
                            # AI message text and surface it as an interactive
                            # card grid. The agent learns this convention via
                            # the bootstrap skill — without it, every choice
                            # has to be typed instead of clicked.
                            # Normalize content to text FIRST. Gemini 3.x
                            # (gemini-3.5-flash) returns content as a LIST of
                            # parts ([{type:"text",...}, thinking blocks]) rather
                            # than a plain string like 2.5-flash. Parsing only the
                            # str case silently dropped [OPTIONS]/[PAPERS] markers
                            # on Gemini 3 → no clickable choice cards. Join the
                            # text parts so markers are found regardless of model.
                            content = _text_content(getattr(m, "content", ""))
                            if content:
                                # Two marker shapes can ride on the same
                                # message: [OPTIONS] (clickable choices,
                                # always last line) and [PAPERS] (the
                                # foundational-citations panel, anywhere
                                # inline). When both are present, the
                                # papers panel wins — choices are usually a
                                # follow-up question the user can also type,
                                # but the papers panel carries the actual
                                # citation links the user came for.
                                hint = (
                                    _parse_papers_marker(content)
                                    or _parse_options_marker(content)
                                )
                                if hint is not None:
                                    yield {"type": "tool_calls", "payload": hint}
        if _summary_parts:
            # Rides the widget channel every other card uses, so it is
            # persisted in `tool_calls_json` with the message and survives a
            # reload — a notice that only existed in the live stream would
            # vanish from the transcript that students actually scroll back
            # through.
            _summary = "".join(_summary_parts).strip()
            if _summary:
                yield {"type": "tool_calls",
                       "payload": {"widget_type": "context_summary",
                                   "text": _summary}}
    except Exception as e:  # surface failures as events — never a dead stream
        import traceback as _tb
        print(f"\n=== agent.astream crashed in stream_turn (thread={thread_id}) ===",
              file=_sys.stderr, flush=True)
        _tb.print_exc(file=_sys.stderr)
        print("=== end traceback ===\n", file=_sys.stderr, flush=True)
        yield {"type": "error", "message": f"{type(e).__name__}: {e}"}
    # End-of-stream telemetry — tells us whether the silent turn was caused
    # by zero chunks (deepagents returned nothing), or by chunks that
    # didn't translate to user-facing events (empty strings, non-AI types).
    print(f"[agent.stream] end seen_any={_seen_any} mode_counts={_mode_counts} "
          f"msg_types={_msg_type_counts}",
          file=_sys.stderr, flush=True)
    yield {"type": "done"}


def _text_content(content: Any) -> str:
    """Flatten an LLM message's content to plain text.

    2.5-flash returns a string; Gemini 3.x (3.5-flash) returns a list of
    content parts ({type:"text",text:…} plus thinking/signature blocks). Join
    the text parts so downstream marker parsing ([OPTIONS], [PAPERS]) and any
    text inspection works the same across both shapes. Non-text blocks
    (thinking) are skipped — they're never shown to the user.
    """
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for block in content:
            if isinstance(block, dict) and block.get("type") == "text" and block.get("text"):
                parts.append(block["text"])
            elif isinstance(block, str):
                parts.append(block)
        return "".join(parts)
    return ""


def _events_from_message(msg: Any):
    """Token deltas + tool-call starts from a streamed message chunk."""
    if getattr(msg, "type", None) not in ("AIMessageChunk", "ai", "AIMessage"):
        # LangChain v1 chunks report type "AIMessageChunk"; be permissive.
        if not type(msg).__name__.startswith("AIMessage"):
            return
    content = msg.content
    if isinstance(content, str):
        if content:
            yield {"type": "token", "text": content}
    elif isinstance(content, list):
        for block in content:
            if isinstance(block, dict) and block.get("type") == "text" and block.get("text"):
                yield {"type": "token", "text": block["text"]}
    for tc in getattr(msg, "tool_calls", None) or []:
        if tc.get("name"):
            yield {"type": "tool_start", "name": tc["name"], "args": tc.get("args") or {},
                   "id": tc.get("id")}


def _preview(content: Any, limit: int = 200) -> str:
    s = content if isinstance(content, str) else str(content)
    return s[:limit] + ("…" if len(s) > limit else "")
