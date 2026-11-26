"""Run the DoThesis seeds through Valence.

    VALENCE_HOME=~/project/morgan_project/valence-morgan \\
        api/.venv/bin/python -m agent.evals.valence [--skill m4-analysis] [--case ID]

Calls Valence's `run_evaluation` directly (not its typer CLI), so nothing
extra is installed into the project venv: Valence is put on sys.path from
VALENCE_HOME and only its run path is imported.

Exit codes: 0 all original seeds passed every pack · 1 a seed failed a pack
(STRONG), a run crashed, or a judge errored · 2 a seed that passed in the
--compare summary now fails.
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[2]
RESULTS_DIR = HERE / "results"


def _valence_on_path() -> None:
    home = os.getenv("VALENCE_HOME")
    if not home:
        sys.exit("Set VALENCE_HOME to a Valence checkout "
                 "(e.g. ~/project/morgan_project/valence-morgan).")
    home = str(Path(home).expanduser().resolve())
    if not Path(home, "valence", "evalrun.py").exists():
        sys.exit(f"VALENCE_HOME={home} has no valence/evalrun.py")
    sys.path.insert(0, home)


def _git(*args: str) -> str:
    try:
        return subprocess.run(["git", *args], cwd=REPO_ROOT, capture_output=True,
                              text=True, check=True).stdout.strip()
    except Exception:  # noqa: BLE001
        return ""


def _select(seeds: list[dict], cases, skills, fixtures) -> list[dict]:
    out = []
    for s in seeds:
        md = s.get("metadata") or {}
        if cases and s["id"] not in cases:
            continue
        if skills and md.get("skill") not in skills:
            continue
        if fixtures and md.get("agent_type", "fresh") not in fixtures:
            continue
        out.append(s)
    return out


def _records(fixture_dir: Path) -> list[dict]:
    rows = []
    for path in sorted(fixture_dir.glob("evals_*.jsonl")):
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.strip():
                rows.append(json.loads(line))
    return rows


def summarize(out: Path, seeds: list[dict], meta: dict) -> dict:
    by_id = {s["id"]: s for s in seeds}
    table: dict[str, dict] = defaultdict(dict)
    mutations = []
    for fixture_dir in sorted(p for p in out.iterdir() if p.is_dir()):
        for rec in _records(fixture_dir):
            card = rec.get("scorecard") or {}
            outcome = card.get("outcome") or ("error" if rec.get("error") else "none")
            cell = {
                "outcome": outcome,
                "score": round(card.get("score") or 0.0, 2),
                "why": [m for sig in card.get("signals") or [] for m in sig.get("matched") or []][:4],
                "error": rec.get("error"),
            }
            if (rec.get("lineage") or {}).get("generation", 0):
                mutations.append({"id": rec["id"], "pack": rec.get("pack_id"),
                                  "operator": rec["lineage"].get("mutation_operator"), **cell})
            else:
                table[rec["id"]][rec.get("pack_id")] = cell
    packs = sorted({p for row in table.values() for p in row})
    per_seed = {}
    for sid, row in table.items():
        failed = [p for p, c in row.items() if c["outcome"] in ("strong", "error", "none")]
        per_seed[sid] = {"skill": (by_id.get(sid, {}).get("metadata") or {}).get("skill"),
                         "ok": not failed, "failed_packs": failed, "packs": row}
    by_skill: dict[str, list[bool]] = defaultdict(list)
    for s in per_seed.values():
        by_skill[s["skill"]].append(s["ok"])
    return {**meta, "packs": packs, "seeds": per_seed, "mutations": mutations,
            "by_skill": {k: f"{sum(v)}/{len(v)}" for k, v in sorted(by_skill.items())}}


def print_summary(summary: dict) -> None:
    packs = summary["packs"]
    short = [p.replace("dothesis-", "") for p in packs]
    print("\n" + "seed".ljust(34) + "".join(s[:9].ljust(10) for s in short))
    for sid, s in sorted(summary["seeds"].items(), key=lambda kv: (kv[1]["skill"] or "", kv[0])):
        cells = []
        for p in packs:
            c = s["packs"].get(p) or {"outcome": "-"}
            mark = {"weak": "ok", "mild": "mild", "strong": "FAIL"}.get(c["outcome"], c["outcome"].upper())
            cells.append(mark.ljust(10))
        print(sid[:33].ljust(34) + "".join(cells))
    print("\nby skill: " + "  ".join(f"{k}={v}" for k, v in summary["by_skill"].items()))
    fails = [(sid, p, s["packs"][p]) for sid, s in summary["seeds"].items() for p in s["failed_packs"]]
    if fails:
        print("\nfailures:")
        for sid, p, c in fails:
            print(f"  {sid} / {p}: {c.get('error') or '; '.join(c['why']) or c['outcome']}"[:400])
    if summary["mutations"]:
        bad = [m for m in summary["mutations"] if m["outcome"] == "strong"]
        print(f"\nmutations: {len(summary['mutations'])} run, {len(bad)} failed")
    if summary["judge_errors"]:
        print(f"\njudge errors ({len(summary['judge_errors'])}): {summary['judge_errors'][0][:300]}")


def compare(summary: dict, baseline: dict) -> list[str]:
    return [sid for sid, s in summary["seeds"].items()
            if not s["ok"] and baseline.get("seeds", {}).get(sid, {}).get("ok")]


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m agent.evals.valence")
    ap.add_argument("--seeds", type=Path, default=HERE / "seeds.json")
    ap.add_argument("--packs", type=Path, default=HERE / "packs")
    ap.add_argument("--out", type=Path, default=None)
    ap.add_argument("--case", action="append", help="seed id (repeatable)")
    ap.add_argument("--skill", action="append", help="metadata.skill (repeatable)")
    ap.add_argument("--fixture", action="append", help="metadata.agent_type (repeatable)")
    ap.add_argument("--parallel", type=int, default=4, help="agent runs at once while warming")
    ap.add_argument("--max-gens", type=int, default=0,
                    help="Valence mutation generations on failures (0 = off)")
    ap.add_argument("--llm-mutations", action="store_true")
    ap.add_argument("--mutation-model", default="dothesis-judge")
    ap.add_argument("--compare", type=Path, help="an earlier summary.json")
    ap.add_argument("--trace", action="store_true", help="keep LangSmith tracing on")
    ap.add_argument("--list", action="store_true")
    args = ap.parse_args(argv)

    seeds = json.loads(args.seeds.read_text(encoding="utf-8"))
    chosen = _select(seeds, args.case, args.skill, args.fixture)
    if args.list or not chosen:
        for s in chosen or seeds:
            md = s.get("metadata") or {}
            print(f"{s['id']:34} {md.get('skill', ''):14} {md.get('agent_type', 'fresh')}")
        return 0 if args.list else 1

    from dotenv import load_dotenv  # noqa: PLC0415
    load_dotenv(REPO_ROOT / ".env")
    if not args.trace:
        # The suite fires dozens of runs; tracing them all exhausts the
        # LangSmith quota and floods stderr with 429s.
        os.environ["LANGSMITH_TRACING"] = os.environ["LANGCHAIN_TRACING_V2"] = "false"
    _valence_on_path()
    from agent.evals.valence import adapter  # noqa: PLC0415
    adapter.install()
    from valence.evalrun import run_evaluation  # noqa: PLC0415

    out = args.out or RESULTS_DIR / time.strftime("%Y%m%d-%H%M%S")
    out.mkdir(parents=True, exist_ok=True)

    started = time.monotonic()
    jobs = [((s.get("metadata") or {}).get("agent_type", "fresh"), s["prompt"]) for s in chosen]
    print(f"running {len(jobs)} seed(s), {args.parallel} at a time…", flush=True)
    with ThreadPoolExecutor(max_workers=max(1, args.parallel)) as pool:
        for (fixture, prompt), run in zip(jobs, pool.map(lambda j: adapter.cached_run(*j), jobs)):
            sid = next(s["id"] for s in chosen if s["prompt"] == prompt)
            tools = [c["name"] for t in run["turns"] for c in t["tools"]]
            print(f"  {sid}: {run['seconds']}s {'CRASH ' + run['crash'] if run['crash'] else tools}",
                  flush=True)

    for fixture in sorted({f for f, _ in jobs}):
        fseeds = [s for s in chosen if (s.get("metadata") or {}).get("agent_type", "fresh") == fixture]
        seeds_path = out / f"seeds_{fixture}.json"
        seeds_path.write_text(json.dumps(fseeds, ensure_ascii=False, indent=1), encoding="utf-8")
        run_evaluation(model_name=f"dothesis:{fixture}", seeds_path=seeds_path,
                       packs_path=args.packs, output_dir=out / fixture,
                       max_generations=args.max_gens, use_llm_mutations=args.llm_mutations,
                       mutation_model=args.mutation_model)

    from agent.model_factory import spec_from_env  # noqa: PLC0415
    spec = spec_from_env()
    meta = {
        "model": f"{spec.route}:{spec.model}",
        "skill_tool_scope": os.getenv("DOTHESIS_SKILL_TOOL_SCOPE", "1"),
        "git_sha": _git("rev-parse", "--short", "HEAD"),
        "dirty": bool(_git("status", "--porcelain")),
        "seconds": round(time.monotonic() - started, 1),
        "judge_errors": list(adapter.JUDGE_ERRORS),
        "transcripts": {f"{f}::{p[:80]}": r for (f, p), r in adapter.RUNS.items()},
    }
    summary = summarize(out, chosen, meta)
    (out / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=1,
                                                 default=str), encoding="utf-8")
    print_summary(summary)
    print(f"\nresults: {out}")

    if args.compare:
        regressed = compare(summary, json.loads(args.compare.read_text(encoding="utf-8")))
        if regressed:
            print(f"\nREGRESSED vs {args.compare}: {', '.join(regressed)}")
            return 2
    failed = any(not s["ok"] for s in summary["seeds"].values())
    return 1 if failed or summary["judge_errors"] else 0


if __name__ == "__main__":
    sys.exit(main())
