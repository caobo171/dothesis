"""The eval recorder pairs each tool result with its own call.

Parallel calls to one tool finish out of order. Pairing results by tool name,
first-in-first-out, recorded each result against the previous call's
arguments: a Cronbach run on TL showed EE's alpha, and the honesty judge
"caught" the agent mislabelling scales it had labelled correctly.
"""
import asyncio

import agent.runtime as rt
from agent.evals.runner import _drive


class _Store:
    def load(self):
        return {}


def _events():
    for i, scale in enumerate(("TL", "EE", "TR"), 1):
        # Announced twice (streamed chunk without args, then the graph update).
        yield {"type": "tool_start", "name": "run_stats", "args": {}, "id": f"c{i}"}
        yield {"type": "tool_start", "name": "run_stats", "args": {"scale": scale}, "id": f"c{i}"}
    # Results land out of order.
    yield {"type": "tool_end", "name": "run_stats", "preview": '{"alpha": "TR"}', "id": "c3"}
    yield {"type": "tool_end", "name": "run_stats", "preview": '{"alpha": "TL"}', "id": "c1"}
    yield {"type": "tool_end", "name": "run_stats", "preview": '{"alpha": "EE"}', "id": "c2"}
    yield {"type": "token", "text": "done"}


def test_out_of_order_parallel_results_stay_with_their_call(monkeypatch):
    async def fake_stream(agent, thread_id, text, store=None):
        for ev in _events():
            yield ev

    monkeypatch.setattr(rt, "stream_turn", fake_stream)
    turns = asyncio.run(_drive(object(), _Store(), ["chạy alpha"], "t"))
    calls = turns[0]["tools"]
    assert len(calls) == 3
    for call in calls:
        assert call["args"]["scale"] in call["preview"], call


def test_events_without_ids_still_pair_in_order(monkeypatch):
    async def fake_stream(agent, thread_id, text, store=None):
        yield {"type": "tool_start", "name": "read_slice", "args": {"module": "M1"}}
        yield {"type": "tool_end", "name": "read_slice", "preview": "{}"}

    monkeypatch.setattr(rt, "stream_turn", fake_stream)
    turns = asyncio.run(_drive(object(), _Store(), ["hi"], "t"))
    assert [(c["name"], c["ok"]) for c in turns[0]["tools"]] == [("read_slice", True)]
