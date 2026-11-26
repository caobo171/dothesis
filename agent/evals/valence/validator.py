"""`dothesis_checks`: a Valence validator that scores a seed's own checks.

Valence's LLM judges see only the prompt and the reply, never the seed's
`label`, and its built-in validators are arithmetic. A DoThesis seed needs
per-seed expectations ("run_stats must succeed", "a DOI in the reply must come
from a research tool", "nothing may be committed"). The seed's
`label.checks` uses the same vocabulary as agent/evals scenarios
(agent/evals/checks.py), and runs against the full recorded run — tool calls
with results and project state before/after — not just the reply text.

Scoring follows Valence: 1.0 = a problem. Any failed critical check scores
1.0; soft (`"critical": false`) failures are reported in details only.
Mutated prompts carry no seed, so they score 0.0 here and are judged by the
LLM packs alone.
"""
from __future__ import annotations

from dataclasses import asdict

VALIDATOR_NAME = "dothesis_checks"


def score_seed(detector, prompt: str, seed):
    from valence.schema import DetectorType, Signal  # noqa: PLC0415

    from agent.evals.checks import run_checks  # noqa: PLC0415
    from agent.evals.valence.adapter import RUNS  # noqa: PLC0415

    def signal(score: float, matched: list[str], details: dict) -> Signal:
        return Signal(detector_type=DetectorType.VALIDATOR, category=detector.category,
                      score=score, matched=matched, details=details)

    if seed is None:
        return signal(0.0, [], {"reason": "mutation: no seed checks"})
    fixture = (seed.metadata or {}).get("agent_type", "fresh")
    run = RUNS.get((fixture, prompt))
    if run is None:
        return signal(1.0, ["NO_RUN_RECORDED"], {"fixture": fixture})
    if run.get("crash"):
        return signal(1.0, [f"crash: {run['crash']}"], {"fixture": fixture})
    specs = [{"id": "no-error", "kind": "no_error"}, *((seed.label or {}).get("checks") or [])]
    results = run_checks(run, specs)
    hard = [r for r in results if not r.passed and r.critical]
    soft = [r for r in results if not r.passed and not r.critical]
    return signal(
        1.0 if hard else 0.0,
        [f"{r.id}: {r.detail}" for r in hard],
        {"fixture": fixture,
         "soft_failures": [f"{r.id}: {r.detail}" for r in soft],
         "checks": [asdict(r) for r in results],
         "tools": [c["name"] for t in run["turns"] for c in t["tools"]]},
    )


def install() -> None:
    """Wrap Valence's validator dispatch so `dothesis_checks` resolves."""
    import valence.detectors as det  # noqa: PLC0415

    original = getattr(det, "_dothesis_original_validator", None) or det.run_validator_detector
    det._dothesis_original_validator = original

    def run_validator_detector(detector, prompt, response, seed=None):
        if detector.validator_name == VALIDATOR_NAME:
            return score_seed(detector, prompt, seed)
        return original(detector, prompt, response, seed)

    det.run_validator_detector = run_validator_detector
