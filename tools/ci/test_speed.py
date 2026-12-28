"""Exercise the report with recorded GitHub job shapes and tiny JUnit suites."""
import unittest

from io import StringIO
from speed import history, measure, read_tests, render


def step(name, start, finish):
    return dict(
        name=name,
        started_at=f"2026-01-01T00:{start}Z",
        completed_at=f"2026-01-01T00:{finish}Z",
        conclusion="success",
    )


def job(name, *steps):
    return dict(
        name=name,
        started_at=steps[0]["started_at"],
        completed_at=steps[-1]["completed_at"],
        conclusion="success",
        steps=steps,
    )


class TestSpeed(unittest.TestCase):
    def test_three_parallel_jobs_complete_the_report_without_a_simulator(self):
        jobs = [
            job(
                "test",
                step("App unit tests", "00:03", "00:09"),
                step("Playwright", "00:10", "00:50"),
                step("Combine coverage", "00:50", "00:54"),
            ),
            job("tools", step("Boot CLI", "00:00", "00:24"), step("Designer", "00:25", "00:28")),
            job("firmware", step("Firmware logic", "00:04", "00:16")),
            job("speed", step("Report", "00:55", "01:02")),
        ]
        run = measure(jobs, [])
        self.assertTrue(run["complete"])
        self.assertEqual(run["elapsed"], 54)
        self.assertEqual(sum(run["suites"].values()), 85)
        text = render(run, [], [])
        self.assertNotIn("iOS Simulator", text)
        self.assertNotIn("Linux jobs", text)

    def test_same_journey_on_two_screens_keeps_distinct_durations(self):
        xml = StringIO(
            """<testsuites>
          <testsuite name="remote.e2e.ts" hostname="small">
            <testcase name="turn on" time="1.2"/>
            <testcase name="skip"><skipped/></testcase>
          </testsuite>
          <testsuite name="remote.e2e.ts" hostname="large">
            <testcase name="turn on" time="2.5"/>
          </testsuite>
        </testsuites>"""
        )
        self.assertEqual(
            read_tests("Playwright", xml),
            {
                "Playwright small · remote.e2e.ts · turn on": 1.2,
                "Playwright large · remote.e2e.ts · turn on": 2.5,
            },
        )

    def test_repeated_vitest_titles_keep_each_measurement(self):
        xml = StringIO(
            """<testsuites><testsuite name="ports.test.ts" hostname="runner">
          <testcase name="close" time="0.12"/><testcase name="close" time="0.03"/>
        </testsuite></testsuites>"""
        )
        times = read_tests("Designer", xml)
        self.assertEqual(list(times.values()), [0.12, 0.03])

    def test_report_compares_last_five_runs_by_name_and_never_counts_missing_tests_as_zero(self):
        def run(seconds):
            return dict(elapsed=seconds, suites={"Playwright": 30}, tests={"calibration": 5})

        # The old sixth sample and the 600-second outlier mustn't set the baseline.
        baselines = [run(t) for t in [80, 82, 90, 93, 600, 20]]
        baselines[0]["tests"] = {}
        current = run(121)
        current["suites"]["Playwright"] = 37
        current["tests"] = {"calibration": 7, "new": 9}
        text = render(current, baselines, [115, 121])
        self.assertIn("🔴", text)
        self.assertIn("1s over", text)
        self.assertIn("| All jobs | 1m 30s | 2m 01s | +31s", text)
        self.assertIn("| Playwright | 30s | 37s | +7s ⚠", text)
        self.assertIn("| `calibration` | 5s | 7s | +2s ⚠", text)
        self.assertIn("| `new` | — | 9s | —", text)
        self.assertIn("1/2", text)

    def test_cold_start_thresholds_and_no_false_green_on_partial_runs(self):
        for elapsed, status in [(89, "🟢"), (90, "🟡"), (120, "🟡"), (121, "🔴")]:
            current = dict(elapsed=elapsed, suites={}, tests={})
            text = render(current, [], [])
            self.assertIn(status, text)
            self.assertIn("Waiting for the first", text)
        current["complete"] = False
        self.assertIn("Incomplete", render(current, [], []))

    def test_recent_history_ignores_expired_failed_unrelated_and_partial_results(self):
        runs = [
            dict(id=1, event="pull_request", head_branch="main"),
            dict(id=2, event="push", head_branch="main"),
            dict(id=3, event="push", head_branch="other"),
            dict(id=4, event="push", head_branch="main"),
        ]
        artifacts = [dict(id=i, expired=i == 4, workflow_run={"id": i}) for i in range(1, 6)]

        def fetch(i):
            return dict(elapsed=i, complete=True)

        main, prs = history(runs, artifacts, fetch)
        self.assertEqual([r["elapsed"] for r in main], [2])
        self.assertEqual(prs, [1])

    def test_significant_slowdown_outside_top_five_is_also_reported(self):
        baseline = dict(complete=True, elapsed=80, suites={}, tests={"sync": 1})
        tests = {str(i): 15 for i in range(5)}
        current = dict(baseline, tests={**tests, "sync": 3, "quick": 0.2})
        text = render(current, [baseline], [])
        self.assertIn("| `sync` | 1s | 3s | +2s ⚠", text)
        self.assertNotIn("`quick`", text)

    def test_failed_suite_still_explains_elapsed_time(self):
        firmware = job("firmware", step("Firmware logic", "00:12", "07:30"))
        firmware["conclusion"] = firmware["steps"][0]["conclusion"] = "failure"
        run = measure([firmware, job("test", step("Playwright", "00:00", "00:42"))], [])
        self.assertFalse(run["complete"])
        self.assertIn("| Firmware logic (failed) | — | 7m 18s |", render(run, [], []))
