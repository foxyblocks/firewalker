/**
 * Markdown for the Actions run summary. report.ts supplies the same merged coverage
 * map used for the downloadable HTML report. Keep the runner's absolute paths out of
 * the table and group nested controls with the screens that use them.
 */
import { relative, sep } from "node:path";
import { createCoverageSummary, type CoverageMap, type CoverageSummary } from "@vitest/istanbul-lib-coverage";

function row(label: string, summary: CoverageSummary): string {
  const { covered, total } = summary.lines;
  const percentages = (["lines", "branches", "functions", "statements"] as const).map((key) =>
    summary[key].total ? `${summary[key].pct}%` : "—",
  );
  return `| ${label} | ${covered} / ${total} | ${percentages.join(" | ")} |`;
}

/** Merge counts before computing percentages so a one-line file can't outweigh a screen. */
export function coverageSummary(coverage: CoverageMap): string {
  const labels: Record<string, string> = { core: "Core", ui: "UI", desktop: "Desktop", transport: "Transport" };
  const areas = new Map<string, CoverageSummary>();
  for (const file of coverage.files()) {
    const path = relative("src", file);
    const label = path.includes(sep) ? labels[path.split(sep)[0]!] ?? "Other" : "Entry points";
    const area = areas.get(label) ?? createCoverageSummary();
    area.merge(coverage.fileCoverageFor(file).toSummary());
    areas.set(label, area);
  }

  return [
    "## Remote coverage",
    "",
    "Vitest and WebKit journeys across `app/src`.",
    "",
    "| Area | Lines covered | Lines | Branches | Functions | Statements |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
    row("**All app code**", coverage.getCoverageSummary()),
    ...Array.from(areas, ([name, summary]) => row(name, summary)).sort(),
    "",
  ].join("\n");
}
