"""Measure the Test workflow and render its advisory two-minute speed report.

GitHub job times include setup, builds and cleanup. Named steps measure each suite
and JUnit gives us individual Vitest and WebKit timings. Only the compact JSON
snapshot travels between runs. Changes to the timing boundaries need a new
artifact version so unrelated workflows or older layouts don't skew the baseline.
"""
import json
import os
import subprocess
from collections import Counter
from datetime import datetime
from io import BytesIO
from pathlib import Path
from statistics import median
from xml.etree import ElementTree
from zipfile import BadZipFile, ZipFile

JOBS = ("test", "tools", "firmware", "ios")
SUITES = ("App unit tests", "Playwright", "Designer", "Boot CLI", "Firmware logic", "iOS Simulator")
BUDGET = 120
TABLE = ["| Measurement | Main median | This run | Delta |", "| --- | ---: | ---: | ---: |"]


def span(jobs):
    """Count parallel work once, from first runner start to last runner finish."""
    if not jobs:
        return None
    start = min(datetime.fromisoformat(job["started_at"]) for job in jobs)
    finish = max(datetime.fromisoformat(job["completed_at"]) for job in jobs)
    return (finish - start).total_seconds()


def read_tests(suite, xml):
    """Vitest's hostname is a runner, Playwright's is the phone size we compare."""
    results = {}
    occurrences = Counter()
    for group in ElementTree.parse(xml).iter("testsuite"):
        label = f"{suite} {group.get('hostname')}" if suite == "Playwright" else suite
        for case in group.findall("testcase"):
            if case.find("skipped") is not None or not case.get("time"):
                continue
            key = f"{label} · {group.get('name')} · {case.get('name')}"
            # Parameterized tests can share the same title in one file.
            occurrences[key] += 1
            if occurrences[key] > 1:
                key += f" ({occurrences[key]})"
            results[key] = float(case.get("time"))
    return results


def measure(jobs, reports):
    """Exclude reporting itself. Treat skipped steps as missing rather than instant."""
    tests = [job for job in jobs if job["name"] in JOBS and job["completed_at"]]
    # A failed step can be the reason for the wait. Preserve its duration for
    # the current report while excluding that entire run from future baselines.
    steps = {
        step["name"]: step
        for job in tests
        for step in job["steps"]
        if step["name"] in SUITES and step["conclusion"] in ("success", "failure")
    }
    failed = [name for name, step in steps.items() if step["conclusion"] == "failure"]
    return {
        "complete": (
            len(tests) == len(JOBS)
            and len(steps) == len(SUITES)
            and not failed
            and all(job["conclusion"] == "success" for job in tests)
        ),
        "elapsed": span(tests),
        "linux": span([job for job in tests if job["name"] != "ios"]),
        "suites": {name: span([step]) for name, step in steps.items()},
        "failed": failed,
        "tests": {key: time for label, xml in reports for key, time in read_tests(label, xml).items()},
    }


def duration(seconds):
    if seconds is None:
        return "—"
    if seconds >= 60:
        minutes, rest = divmod(round(seconds, 1), 60)
        return f"{int(minutes)}m {rest:04.1f}".removesuffix(".0") + "s"
    if 0 < seconds < 1:
        return f"{seconds * 1000:.0f}ms"
    return f"{seconds:.1f}".removesuffix(".0") + "s"


def slowdown(seconds, base, floor):
    return base is not None and seconds is not None and seconds - base >= max(floor, 0.2 * base)


def comparison(label, seconds, base, floor=5):
    """Flag both an absolute and relative slowdown to ignore runner noise."""
    delta = "—"
    if base is not None and seconds is not None:
        change = seconds - base
        if abs(change) >= 0.001:
            delta = ("+" if change > 0 else "−") + duration(abs(change))
        if slowdown(seconds, base, floor):
            delta += " ⚠"
    return f"| {label} | {duration(base)} | {duration(seconds)} | {delta} |"


def render(run, main, previous_prs):
    """Compare like-for-like results. Both histories are newest first, excluding this run."""
    main = main[:5]
    elapsed = run["elapsed"]
    if elapsed is None:
        return "## ⚪ Incomplete test performance\n\nNo completed test jobs were available.\n"
    color = "🟢" if elapsed < 90 else "🟡" if elapsed <= BUDGET else "🔴"
    margin = f"{duration(abs(BUDGET - elapsed))} {'over' if elapsed > BUDGET else 'under'}"
    if elapsed == BUDGET:
        margin = "at"
    if not run.get("complete", True):
        color = "⚪ Incomplete"
        main = []
    lines = [
        f"## {color} Test performance",
        "",
        f"**{duration(elapsed)} elapsed** · {margin} the two-minute budget · "
        f"{duration(sum(run['suites'].values()))} cumulative suite time",
        "",
        "Elapsed time includes setup and builds across parallel test jobs. Reporting time is excluded.",
    ]
    if previous_prs:
        count = sum(t <= BUDGET for t in previous_prs)
        lines.append(
            f"Within budget on {count}/{len(previous_prs)} previous successful PR runs "
            f"({count / len(previous_prs):.0%}, goal 95%)."
        )

    def baseline(field, key=None):
        times = [r[field] if key is None else r[field].get(key) for r in main]
        samples = [v for v in times if v is not None]
        return median(samples) if samples else None

    lines += ["", *TABLE]
    for title, field in [("All jobs", "elapsed"), ("Linux jobs", "linux")]:
        lines.append(comparison(title, run[field], baseline(field)))
    for suite in SUITES:
        label = f"{suite} (failed)" if suite in run.get("failed", []) else suite
        lines.append(comparison(label, run["suites"].get(suite), baseline("suites", suite)))

    if run["tests"]:
        lines += ["", "### Slowest tests and regressions", "", *TABLE]
    # Show up to five additional regressions even if long calibration tests
    # occupy every top spot. Keep the complete list in the JSON artifact.
    shown = 0
    for name, seconds in sorted(run["tests"].items(), key=lambda x: -x[1]):
        base = baseline("tests", name)
        if shown >= 5 and not slowdown(seconds, base, 1):
            continue
        safe = " ".join(name.split()).replace("`", "'").replace("|", "¦")[:150]
        lines.append(comparison(f"`{safe}`", seconds, base, floor=1))
        shown += 1
        if shown == 10:
            break
    lines.append("")
    if not run.get("complete", True):
        lines.append("Some checks did not finish successfully. This run is excluded from comparisons.")
    elif main:
        lines.append(f"Baseline uses {len(main)} comparable successful runs on `main`.")
        lines.append(
            "⚠ marks an increase of at least 20% and 5s for jobs or suites, or 1s for individual tests."
        )
    else:
        lines.append(
            "Waiting for the first comparable successful run on `main`. Missing comparisons show —."
        )
    return "\n".join(lines) + "\n"


def history(runs, artifacts, fetch):
    """Join successful Test runs with versioned artifacts, newest first.

    Only pushes to main can set the baseline. A PR whose branch is named main
    contributes to the rolling on-budget rate like any other PR.
    """
    available = {a["workflow_run"]["id"]: a["id"] for a in artifacts if not a["expired"]}
    main, prs = [], []
    for run in runs:
        if run["id"] not in available:
            continue
        baseline = run["event"] == "push" and run["head_branch"] == "main"
        if not (baseline and len(main) < 5 or run["event"] == "pull_request" and len(prs) < 20):
            continue
        try:
            result = fetch(available[run["id"]])
            if not result["complete"]:
                continue
            if baseline:
                main.append(result)
            elif isinstance(result["elapsed"], (float, int)):
                prs.append(result["elapsed"])
        except (subprocess.SubprocessError, BadZipFile, KeyError, ValueError, TypeError):
            print(f"::warning::Skipping unavailable speed data from run {run['id']}")
    return main, prs


def api(path):
    """The reporting job grants gh read-only access to this repository's Actions runs."""
    return subprocess.check_output(
        ["gh", "api", f"repos/{os.environ['GITHUB_REPOSITORY']}/actions/{path}"], timeout=20
    )


def snapshot(artifact_id):
    # PR artifacts can come from forks. Read bounded JSON without extracting files.
    with ZipFile(BytesIO(api(f"artifacts/{artifact_id}/zip"))) as archive:
        with archive.open("speed.json") as file:
            return json.loads(file.read(1_000_000))


def main():
    jobs = json.loads(api(f"runs/{os.environ['GITHUB_RUN_ID']}/jobs"))["jobs"]
    reports = [("App unit tests", "app.xml"), ("Playwright", "webkit.xml"), ("Designer", "designer.xml")]
    current = measure(
        jobs, [(label, Path("timings", name)) for label, name in reports if Path("timings", name).exists()]
    )
    try:
        runs = json.loads(api("workflows/test.yml/runs?status=success&per_page=100"))["workflow_runs"]
        artifacts = json.loads(api("artifacts?name=test-speed-v1&per_page=100"))["artifacts"]
        baseline, prs = history(runs, artifacts, snapshot)
    except subprocess.SubprocessError:
        print("::warning::No speed history available. Reporting current timings only.")
        baseline, prs = [], []

    out = Path("speed-report")
    out.mkdir(exist_ok=True)
    (out / "speed.json").write_text(json.dumps(current, indent=2))
    (out / "summary.md").write_text(render(current, baseline, prs))


if __name__ == "__main__":
    main()
