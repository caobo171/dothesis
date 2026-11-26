"""Show the model only the tools of the skills it has read.

Every model call used to carry all ~30 DoThesis tool schemas (~7.8k tokens),
so an M1 topic chat still saw run_stats, the SmartPLS parsers, the defense
drill and the humanizer. This middleware narrows what the model SEES: each
SKILL.md declares `allowed-tools` in its frontmatter, and a skill's tools
become visible once the model has read that skill in this thread.

Decision: the scope is VISIBILITY, never permission. The tool node still holds
every tool, so a call to a hidden tool (from an earlier turn's memory, or an
injected directive) runs normally. That keeps the AGENTS.md invariant "focus is
advisory, never a router or tool restriction": nothing is keyed on focus and
nothing the model asks for is refused.

What stays visible from the first call:
- every tool the system prompt names (it tells the model to call them in any
  context: export_docx, backfill_upstream_modules, quick_sources, …);
- the root `dothesis` skill's tools (read first every conversation; the state
  and blocker tools the per-turn directives refer to);
- every tool that is not a DoThesis domain tool (the deepagents filesystem and
  todo tools — this middleware only scopes the names it was given).

Fail-open everywhere: a skill with no `allowed-tools` unlocks every scoped tool
when read, an unreadable skills dir or any error in here passes the full tool
list through, and `DOTHESIS_SKILL_TOOL_SCOPE=0` turns the whole thing off.

The set of read skills is kept in graph state (checkpointed per thread) and
only ever grows, so summarization dropping the old read_file messages cannot
take a tool away mid-thread — and a tool the history already called is never
missing from a later call's tool list.

Layering: agent/ must never import app/ — stdlib + langchain only.
"""
from __future__ import annotations

import logging
import os
import re
from pathlib import Path
from typing import Annotated, Any, Iterable

from langchain.agents.middleware import AgentMiddleware
from langchain.agents.middleware.types import AgentState, PrivateStateAttr
from typing_extensions import NotRequired

logger = logging.getLogger(__name__)

ENV_FLAG = "DOTHESIS_SKILL_TOOL_SCOPE"
ROOT_SKILL = "dothesis"

# /skills/<skill-dir>/... — any file under a skill (SKILL.md or a reference)
# counts as reading that skill.
_SKILL_PATH_RE = re.compile(r"(?:^|/)skills/([a-z0-9][a-z0-9-]*)(?:/|$)")
_FRONTMATTER_RE = re.compile(r"\A---\s*\n(.*?)\n---\s*(?:\n|\Z)", re.S)
_ALLOWED_RE = re.compile(r"^allowed-tools\s*:\s*(.*)$", re.M)


def scope_enabled() -> bool:
    """On unless DOTHESIS_SKILL_TOOL_SCOPE is 0/false/off."""
    return os.getenv(ENV_FLAG, "1").strip().lower() not in {"0", "false", "off", "no"}


def read_allowed_tools(skills_dir: str | Path) -> dict[str, list[str] | None]:
    """Map skill dir name → its `allowed-tools`, or None when it declares none.

    Same format deepagents parses (a space-separated string, commas tolerated),
    read with a regex rather than a YAML load so a malformed description in one
    skill cannot hide every other skill's list.
    """
    out: dict[str, list[str] | None] = {}
    for skill_md in sorted(Path(skills_dir).glob("*/SKILL.md")):
        try:
            text = skill_md.read_text(encoding="utf-8")
        except OSError:
            continue
        fm = _FRONTMATTER_RE.match(text)
        match = _ALLOWED_RE.search(fm.group(1)) if fm else None
        if match is None:
            out[skill_md.parent.name] = None
            continue
        raw = match.group(1).strip().strip("'\"")
        out[skill_md.parent.name] = [t.strip(",").strip() for t in raw.split()
                                     if t.strip(",").strip()]
    return out


def tools_named_in(text: str, names: Iterable[str]) -> set[str]:
    """The tool names that appear as whole words in `text`."""
    return {n for n in names if re.search(rf"\b{re.escape(n)}\b", text or "")}


def skills_read_in(messages: Iterable[Any]) -> set[str]:
    """Skill dirs the model asked to read, from read_file calls in the history."""
    found: set[str] = set()
    for message in messages or []:
        for call in getattr(message, "tool_calls", None) or []:
            if call.get("name") != "read_file":
                continue
            args = call.get("args") or {}
            path = args.get("file_path") or args.get("path") or ""
            match = _SKILL_PATH_RE.search(str(path))
            if match:
                found.add(match.group(1))
    return found


class _ToolScopeState(AgentState):
    # Checkpointed (no UntrackedValue): the unlocked set must outlive the turn
    # and the summarization that drops the read_file messages it came from.
    skills_loaded: NotRequired[Annotated[list[str], PrivateStateAttr]]


class SkillToolScopeMiddleware(AgentMiddleware):
    """Hide domain tools until a skill that allows them has been read."""

    state_schema = _ToolScopeState

    def __init__(
        self,
        *,
        scoped_tools: Iterable[str],
        always_visible: Iterable[str],
        allowed_by_skill: dict[str, list[str] | None],
        enabled: bool | None = None,
    ) -> None:
        super().__init__()
        self.scoped = frozenset(scoped_tools)
        self.allowed_by_skill = dict(allowed_by_skill)
        root = self.allowed_by_skill.get(ROOT_SKILL) or []
        self.always = frozenset(always_visible) | frozenset(root)
        self.enabled = scope_enabled() if enabled is None else enabled
        unknown = {t for tools in self.allowed_by_skill.values() for t in tools or []
                   if t not in self.scoped}
        if unknown:
            # A typo in a SKILL.md would silently hide the tool it meant to
            # unlock; say so once at build time instead.
            logger.warning("allowed-tools names no such tool: %s", sorted(unknown))

    # -- what the model may see ----------------------------------------------

    def visible_tools(self, skills: Iterable[str]) -> set[str]:
        visible = set(self.always)
        for skill in skills:
            if skill not in self.allowed_by_skill:
                continue  # not a skill dir we know (or a typo'd path): unlock nothing
            allowed = self.allowed_by_skill[skill]
            if allowed is None:
                return set(self.scoped)  # skill declares no list → fail open
            visible.update(allowed)
        return visible

    def _loaded(self, state: Any, messages: Iterable[Any]) -> set[str]:
        stored = (state or {}).get("skills_loaded") or []
        return set(stored) | skills_read_in(messages)

    # -- hooks ----------------------------------------------------------------

    def before_model(self, state, runtime) -> dict[str, Any] | None:
        if not self.enabled:
            return None
        try:
            stored = set(state.get("skills_loaded") or [])
            loaded = stored | skills_read_in(state.get("messages", []))
        except Exception:  # noqa: BLE001 — observation must never break a turn
            return None
        if loaded == stored:
            return None
        return {"skills_loaded": sorted(loaded)}

    async def abefore_model(self, state, runtime) -> dict[str, Any] | None:
        return self.before_model(state, runtime)

    def _scoped_request(self, request):
        if not self.enabled:
            return request
        try:
            visible = self.visible_tools(self._loaded(request.state, request.messages))
            tools = [t for t in request.tools
                     if _tool_name(t) not in self.scoped or _tool_name(t) in visible]
        except Exception:  # noqa: BLE001 — any doubt → the full list
            logger.exception("tool scope failed; passing every tool through")
            return request
        if len(tools) == len(request.tools):
            return request
        return request.override(tools=tools)

    def wrap_model_call(self, request, handler):
        return handler(self._scoped_request(request))

    async def awrap_model_call(self, request, handler):
        return await handler(self._scoped_request(request))


def _tool_name(tool: Any) -> str | None:
    if isinstance(tool, dict):
        return tool.get("name") or (tool.get("function") or {}).get("name")
    return getattr(tool, "name", None)
