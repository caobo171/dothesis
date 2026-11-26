"""Per-skill tool scope (agent/tool_scope.py).

The model sees a domain tool only once a skill that allows it has been read,
plus the tools the system prompt names and the root skill's tools. Visibility
only: every tool stays callable, and anything uncertain fails open.
"""
import asyncio
from types import SimpleNamespace

import pytest
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage, HumanMessage
from langchain_core.outputs import ChatGeneration, ChatResult
from pydantic import PrivateAttr

import agent.runtime as rt
from agent.tool_scope import (
    ROOT_SKILL,
    SkillToolScopeMiddleware,
    read_allowed_tools,
    skills_read_in,
    tools_named_in,
)


def _real_tool_names(tmp_path, monkeypatch) -> list[str]:
    captured = {}
    monkeypatch.setattr(rt, "create_deep_agent", lambda **k: captured.update(k) or object())
    monkeypatch.setattr(rt, "register_agent_compact_threshold", lambda *a, **k: None)
    monkeypatch.setattr(rt, "_default_model", lambda: object())
    rt.build_agent(tmp_path)
    return [t.name for t in captured["tools"]], captured["middleware"]


def _read_call(path: str, call_id: str = "r1") -> AIMessage:
    return AIMessage(content="", tool_calls=[{
        "name": "read_file", "args": {"file_path": path}, "id": call_id, "type": "tool_call"}])


# -- the real skills ----------------------------------------------------------

def test_every_skill_declares_tools_that_exist(tmp_path, monkeypatch):
    names, _ = _real_tool_names(tmp_path, monkeypatch)
    allowed = read_allowed_tools(rt.SKILLS_DIR)
    assert allowed, "no skills found"
    for skill, tools in allowed.items():
        # None would silently fail open and unlock everything; every shipped
        # skill should say what it needs.
        assert tools is not None, f"{skill} has no allowed-tools"
        assert set(tools) <= set(names), f"{skill} names unknown tools {set(tools) - set(names)}"


def test_every_tool_is_reachable_from_some_skill_or_the_prompt(tmp_path, monkeypatch):
    names, _ = _real_tool_names(tmp_path, monkeypatch)
    allowed = read_allowed_tools(rt.SKILLS_DIR)
    reachable = tools_named_in(rt.SYSTEM_PROMPT, names)
    for tools in allowed.values():
        reachable |= set(tools or [])
    assert set(names) <= reachable, f"never visible: {set(names) - reachable}"


def test_deepagents_still_parses_every_skill():
    from deepagents.middleware.skills import _parse_skill_metadata
    for skill_md in rt.SKILLS_DIR.glob("*/SKILL.md"):
        meta = _parse_skill_metadata(skill_md.read_text(encoding="utf-8"),
                                     str(skill_md), skill_md.parent.name)
        assert meta is not None, skill_md
        assert meta["allowed_tools"], skill_md


def test_build_agent_scopes_out_module_tools_at_the_start(tmp_path, monkeypatch):
    names, middleware = _real_tool_names(tmp_path, monkeypatch)
    scope = next(m for m in middleware if isinstance(m, SkillToolScopeMiddleware))
    start = scope.visible_tools(set())
    # Named in the system prompt or the root skill → visible from call one.
    for name in ("read_slice", "commit_slice", "export_docx", "backfill_upstream_modules",
                 "quick_sources", "research_scout", "parse_reference", "flag_blocker"):
        assert name in start
    # Module tools wait for their skill.
    for name in ("run_stats", "humanize_text", "generate_committee_questions",
                 "parse_smartpls_export", "make_google_form_script"):
        assert name not in start
    assert "run_stats" in scope.visible_tools({"dothesis-m4-analysis"})
    assert "humanize_text" in scope.visible_tools({"dothesis-humanize"})


# -- unit behaviour -----------------------------------------------------------

def _scope(**kw) -> SkillToolScopeMiddleware:
    defaults = dict(
        scoped_tools=["read_slice", "commit_slice", "run_stats", "humanize_text", "export_docx"],
        always_visible=["export_docx"],
        allowed_by_skill={ROOT_SKILL: ["read_slice", "commit_slice"],
                          "dothesis-m4-analysis": ["run_stats"],
                          "dothesis-loose": None},
        enabled=True,
    )
    defaults.update(kw)
    return SkillToolScopeMiddleware(**defaults)


def test_skill_reads_are_found_in_tool_calls():
    msgs = [HumanMessage("hi"),
            _read_call("/skills/dothesis-m4-analysis/SKILL.md"),
            _read_call("/skills/dothesis-m3-design/references/questionnaire-quality.md", "r2"),
            _read_call("/uploads/data.csv", "r3")]
    assert skills_read_in(msgs) == {"dothesis-m4-analysis", "dothesis-m3-design"}


def test_a_skill_without_a_list_fails_open():
    assert _scope().visible_tools({"dothesis-loose"}) == {
        "read_slice", "commit_slice", "run_stats", "humanize_text", "export_docx"}


def test_an_unknown_skill_unlocks_nothing():
    assert _scope().visible_tools({"not-a-skill"}) == {"read_slice", "commit_slice", "export_docx"}


class _Req(SimpleNamespace):
    def override(self, **kw):
        return _Req(**{**self.__dict__, **kw})


def _tools(*names):
    return [SimpleNamespace(name=n) for n in names]


def test_wrap_model_call_filters_only_scoped_tools():
    seen = []
    req = _Req(tools=_tools("read_slice", "run_stats", "humanize_text", "ls", "read_file"),
               messages=[HumanMessage("hi")], state={})
    _scope().wrap_model_call(req, lambda r: seen.append([t.name for t in r.tools]))
    # deepagents' own tools (ls, read_file) are never scoped.
    assert seen == [["read_slice", "ls", "read_file"]]


def test_reading_the_skill_in_this_call_history_unlocks_its_tools():
    seen = []
    req = _Req(tools=_tools("read_slice", "run_stats"),
               messages=[_read_call("/skills/dothesis-m4-analysis/SKILL.md")], state={})
    _scope().wrap_model_call(req, lambda r: seen.append([t.name for t in r.tools]))
    assert seen == [["read_slice", "run_stats"]]


def test_unlocked_skills_survive_summarization_via_state():
    seen = []
    req = _Req(tools=_tools("read_slice", "run_stats"), messages=[HumanMessage("summary")],
               state={"skills_loaded": ["dothesis-m4-analysis"]})
    _scope().wrap_model_call(req, lambda r: seen.append([t.name for t in r.tools]))
    assert seen == [["read_slice", "run_stats"]]


def test_before_model_records_reads_and_only_grows():
    scope = _scope()
    state = {"messages": [_read_call("/skills/dothesis-m4-analysis/SKILL.md")],
             "skills_loaded": ["dothesis-humanize"]}
    assert scope.before_model(state, None) == {
        "skills_loaded": ["dothesis-humanize", "dothesis-m4-analysis"]}
    state["skills_loaded"] = ["dothesis-humanize", "dothesis-m4-analysis"]
    assert scope.before_model(state, None) is None


@pytest.mark.parametrize("flag", ["0", "false", "off"])
def test_env_flag_turns_it_off(monkeypatch, flag):
    monkeypatch.setenv("DOTHESIS_SKILL_TOOL_SCOPE", flag)
    scope = _scope(enabled=None)
    seen = []
    req = _Req(tools=_tools("read_slice", "run_stats"), messages=[], state={})
    scope.wrap_model_call(req, lambda r: seen.append([t.name for t in r.tools]))
    assert seen == [["read_slice", "run_stats"]]


def test_an_error_inside_passes_every_tool_through():
    scope = _scope()
    seen = []
    req = _Req(tools=_tools("read_slice", "run_stats"), messages=None, state=object())
    scope.wrap_model_call(req, lambda r: seen.append([t.name for t in r.tools]))
    assert seen == [["read_slice", "run_stats"]]


# -- end to end through the compiled agent -------------------------------------

class _RecordingModel(BaseChatModel):
    """Reads the M4 skill, then answers; records the tool names of each call."""

    bound: list = []
    _step: int = PrivateAttr(default=0)

    @property
    def _llm_type(self) -> str:
        return "recording-fake"

    def bind_tools(self, tools, **kwargs):
        self.bound.append(sorted(getattr(t, "name", None) or t.get("name")
                                 or t["function"]["name"] for t in tools))
        return self

    def _generate(self, messages, stop=None, run_manager=None, **kwargs) -> ChatResult:
        self._step += 1
        if self._step == 1:
            msg = _read_call("/skills/dothesis-m4-analysis/SKILL.md")
        else:
            msg = AIMessage(content="Đã đọc hướng dẫn phân tích.")
        return ChatResult(generations=[ChatGeneration(message=msg)])


def test_compiled_agent_offers_run_stats_only_after_the_m4_skill_is_read(tmp_path):
    from langgraph.checkpoint.memory import InMemorySaver

    model = _RecordingModel(bound=[])
    agent = rt.build_agent(tmp_path, model=model, checkpointer=InMemorySaver())

    async def go():
        return [ev async for ev in rt.stream_turn(agent, "t-scope", "chạy cronbach alpha")]
    events = asyncio.run(go())

    assert not [e for e in events if e.get("type") == "error"], events
    assert len(model.bound) >= 2
    assert "run_stats" not in model.bound[0]
    assert "export_docx" in model.bound[0]      # named in the system prompt
    assert "read_file" in model.bound[0]        # deepagents' own tools untouched
    assert "run_stats" in model.bound[-1]
    assert "humanize_text" not in model.bound[-1]
