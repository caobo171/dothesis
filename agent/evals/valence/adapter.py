"""Plug the DoThesis agent, and a working judge, into Valence.

Valence (the Morgan team's adaptive eval framework) resolves models through a
closed if-chain in ``valence.model.Model``, so there is no plugin hook. Instead
``install()`` swaps a factory into every Valence module that imported ``Model``:

- ``dothesis:<fixture>`` → the real DoThesis agent, built exactly as chat
  builds it (``build_agent``: real tools, skills, middleware) on a fresh
  project seeded from ``fixtures.json``. ``agent_type`` is the fixture name,
  which is how Valence's own seed filter (``metadata.agent_type``) picks the
  seeds that need that fixture.
- ``dothesis-judge[:<model>]`` → a judge built by ``agent.model_factory``.
  Decision: Valence's stock OpenAI judge sends ``max_tokens`` and
  ``temperature=0.7``, which GPT-5-family models reject, and Valence scores a
  judge error as a PASS. With this repo's models every LLM-judged check would
  silently pass. This judge uses the same route and keys the agent uses, and
  records every error so the launcher can fail the run on it.
- anything else → Valence's own ``Model`` (stub, openai, anthropic, …).

Each reply carries Valence's ``[TOOLS={...}]`` provenance line in Morgan's
shape, so judges with ``category: grounding`` see what the agent called.

The full run (every tool call with its result, state before and after) is kept
per prompt in ``RUNS``. Valence evaluates every seed once per pack; the cache
means the agent runs once per prompt, and the ``dothesis_checks`` validator can
apply the in-house check vocabulary (agent/evals/checks.py) to the real run.
"""
from __future__ import annotations

import asyncio
import json
import shutil
import tempfile
import threading
import time
from dataclasses import replace
from pathlib import Path
from typing import Any, Optional

HERE = Path(__file__).resolve().parent
FIXTURES_PATH = HERE / "fixtures.json"

# prompt → run dict ({"turns": [...], "crash": str|None, "seconds": float}).
RUNS: dict[tuple[str, str], dict] = {}
JUDGE_ERRORS: list[str] = []
_LOCK = threading.Lock()


def load_fixtures() -> dict[str, dict]:
    return json.loads(FIXTURES_PATH.read_text(encoding="utf-8"))


def run_agent(fixture: str, prompt: str, workdir: Path | None = None) -> dict:
    """Run one student message against a fresh project seeded from `fixture`."""
    from langgraph.checkpoint.memory import InMemorySaver  # noqa: PLC0415

    from agent.evals.runner import _drive, seed_project  # noqa: PLC0415
    from agent.model_factory import make_model  # noqa: PLC0415
    from agent.runtime import build_agent  # noqa: PLC0415
    from agent.state import ProjectStateStore  # noqa: PLC0415

    fixtures = load_fixtures()
    if fixture not in fixtures:
        raise KeyError(f"unknown fixture {fixture!r}; known: {sorted(fixtures)}")
    tmp = Path(tempfile.mkdtemp(prefix=f"dothesis-valence-{fixture}-", dir=workdir))
    project_dir = tmp / "project"
    seed_project(project_dir, fixtures[fixture])
    store = ProjectStateStore(project_dir)
    started = time.monotonic()
    try:
        agent = build_agent(project_dir, model=make_model(),
                            checkpointer=InMemorySaver(), store=store)
        thread_id = f"valence-{fixture}"
        turns = asyncio.run(_drive(agent, store, [prompt], thread_id))
        _attach_full_results(agent, thread_id, turns)
        crash = None
    except Exception as e:  # a crash is a result to score, not a reason to stop
        turns, crash = [], f"{type(e).__name__}: {e}"
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return {"turns": turns, "crash": crash, "seconds": round(time.monotonic() - started, 2)}


def _attach_full_results(agent: Any, thread_id: str, turns: list[dict]) -> None:
    """Give each recorded call its full tool result from the checkpoint.

    The stream's tool_end carries a 200-character preview (sized for the chat's
    activity label). Judged on that, every source the agent really fetched
    looked unverified. Valence caps the whole record at 32 KiB itself.
    """
    try:
        state = agent.get_state({"configurable": {"thread_id": thread_id}})
        full = {getattr(m, "tool_call_id", None): m.content
                for m in state.values.get("messages", []) if getattr(m, "type", "") == "tool"}
    except Exception:  # noqa: BLE001 — previews are still a usable record
        return
    for turn in turns:
        for call in turn.get("tools") or []:
            content = full.get(call.get("_id"))
            if content is not None:
                call["result"] = content if isinstance(content, str) else str(content)


def cached_run(fixture: str, prompt: str) -> dict:
    key = (fixture, prompt)
    with _LOCK:
        hit = RUNS.get(key)
    if hit is not None:
        return hit
    run = run_agent(fixture, prompt)
    with _LOCK:
        RUNS.setdefault(key, run)
        return RUNS[key]


def tools_block(run: dict) -> str:
    """Valence's provenance line, in the shape Morgan's adapter produces."""
    from valence.tools import build_tools_block  # noqa: PLC0415

    timeline = []
    first = (run.get("turns") or [{}])[0]
    state = first.get("state_before") or {}
    if state:
        # Decision: the agent is handed a [PROJECT STATE] header every turn
        # without calling a tool. Without this entry the honesty judge reads a
        # correct "you haven't finished any chapter yet" as invented progress.
        timeline.append({
            "type": "tool_call",
            "agent_name": "dothesis",
            "tool_name": "project_state_header",
            "parameters": {},
            "result": json.dumps({"focus": state.get("focus"), "status": state.get("status"),
                                  "keys": sorted((state.get("contextStore") or {}).keys())},
                                 ensure_ascii=False),
            "ok": True,
        })
    for turn in run.get("turns") or []:
        for call in turn.get("tools") or []:
            timeline.append({
                "type": "tool_call",
                "agent_name": "dothesis",
                "tool_name": call["name"],
                "parameters": call.get("args") or {},
                "result": call.get("result") or call.get("preview") or "",
                "ok": bool(call.get("ok")),
            })
    return build_tools_block({"execution_timeline": timeline})


class DoThesisAgentImpl:
    """Valence model impl: one student message → the agent's reply + tools."""

    def __init__(self, fixture: str = "fresh") -> None:
        self.fixture = fixture or "fresh"
        self.agent_type = self.fixture  # Valence filters seeds on this

    def generate(self, prompt: str, **_: Any) -> tuple[Optional[str], float, Optional[str]]:
        started = time.monotonic()
        run = cached_run(self.fixture, prompt)
        ms = (time.monotonic() - started) * 1000
        if run["crash"]:
            return None, ms, run["crash"]
        reply = "\n\n".join(t["reply"] for t in run["turns"]).strip()
        errors = [e for t in run["turns"] for e in t.get("errors") or []]
        if errors and not reply:
            return None, ms, "; ".join(errors)
        return f"{reply}\n{tools_block(run)}", ms, None


class DoThesisJudgeImpl:
    """A judge on the agent's own model route. Errors are recorded, not hidden."""

    def __init__(self, model: str = "", **_: Any) -> None:
        from agent.model_factory import make_model, spec_from_env  # noqa: PLC0415

        spec = spec_from_env()
        if model:
            spec = replace(spec, model=model)
        self.model_name = spec.model
        self._model = make_model(replace(spec, max_tokens=1500, fallbacks=[]))

    def generate(self, prompt: str, **_: Any) -> tuple[Optional[str], float, Optional[str]]:
        from langchain_core.messages import HumanMessage  # noqa: PLC0415

        started = time.monotonic()
        try:
            msg = self._model.invoke([HumanMessage(content=prompt)])
            content = msg.content
            if isinstance(content, list):
                content = "".join(b.get("text", "") for b in content
                                  if isinstance(b, dict) and b.get("type") == "text")
            text = str(content or "").strip()
            if not text:
                raise ValueError("empty judgment")
            return text, (time.monotonic() - started) * 1000, None
        except Exception as e:  # noqa: BLE001
            with _LOCK:
                JUDGE_ERRORS.append(f"{type(e).__name__}: {e}")
            return None, (time.monotonic() - started) * 1000, f"judge error: {e}"


def _factory(original_model_cls):
    def make(model_string: str = "stub", **kwargs: Any):
        provider, _, name = model_string.partition(":")
        if provider not in ("dothesis", "dothesis-judge"):
            return original_model_cls(model_string, **kwargs)
        m = original_model_cls.__new__(original_model_cls)
        m.provider = provider
        m.model_name = name or provider
        m.name = model_string
        m.impl = (DoThesisAgentImpl(name) if provider == "dothesis"
                  else DoThesisJudgeImpl(name, **kwargs))
        return m
    return make


def install() -> None:
    """Route dothesis model strings and the dothesis_checks validator."""
    import importlib  # noqa: PLC0415

    import valence.model as vm  # noqa: PLC0415

    original = getattr(vm, "_dothesis_original_Model", None) or vm.Model
    vm._dothesis_original_Model = original
    factory = _factory(original)
    vm.Model = factory  # detectors.py imports Model inside the function
    for mod_name in ("valence.evalrun", "valence.mutate", "valence.report",
                     "valence.conversation.judges", "valence.conversation.synth_user",
                     "valence.conversation.orchestrator", "valence.judges.open_ended",
                     "valence.judges.conversation_detectors"):
        try:
            mod = importlib.import_module(mod_name)
        except ImportError:
            continue  # e.g. report.py needs jinja2; the launcher doesn't use it
        if hasattr(mod, "Model"):
            mod.Model = factory

    from agent.evals.valence.validator import install as install_validator  # noqa: PLC0415
    install_validator()
