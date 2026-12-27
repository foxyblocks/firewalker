/**
 * Produce one app/src report. Each Playwright test runs in a fresh page, so merge
 * its counters with the other pages before mapping back to source locations.
 * Vitest already maps its results and includes files neither suite reached.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { createCoverageMap } from "@vitest/istanbul-lib-coverage";
import { create, createContext } from "@vitest/istanbul-lib-report";
import { createSourceMapStore } from "@vitest/istanbul-lib-source-maps";
import { coverageSummary } from "./summary";

const output = "output/playwright";
const browser = createCoverageMap({});
for (const file of readdirSync(output, { recursive: true, encoding: "utf8" })) {
  if (basename(file) === "coverage.json") browser.merge(JSON.parse(readFileSync(join(output, file), "utf8")));
}
if (!browser.files().length) throw new Error("Missing WebKit coverage");

const coverageMap = createCoverageMap(JSON.parse(readFileSync("coverage/vitest.json", "utf8")));
const webkit = await createSourceMapStore().transformCoverage(browser);
// Vitest supplies zero-hit placeholders for unimported screens. JSX locations can
// differ slightly between builds, so replace those placeholders instead of counting
// a branch twice. Keep every file that neither suite reached in the denominator.
const loaded = new Set(webkit.files());
coverageMap.filter((path) => !loaded.has(path) || coverageMap.fileCoverageFor(path).toSummary().statements.covered > 0);
coverageMap.merge(webkit);

const context = createContext({ coverageMap, dir: "coverage" });
for (const report of ["text", "html", "json", "json-summary"] as const) create(report).execute(context);

// Actions adds the artifact URL once the upload has completed.
writeFileSync("coverage/summary.md", coverageSummary(coverageMap));
