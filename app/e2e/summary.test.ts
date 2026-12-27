import { resolve } from "node:path";
import { createCoverageMap, createFileCoverage } from "@vitest/istanbul-lib-coverage";
import { expect, test } from "vitest";
import { coverageSummary } from "./summary";

test("the Actions summary weights nested files by line count and includes untouched entry points", () => {
  const coverage = createCoverageMap({});
  function addFile(name: string, hits: number[]) {
    const file = createFileCoverage(resolve("src", name));
    hits.forEach((count, i) => {
      file.statementMap[i] = { start: { line: i + 1, column: 0 }, end: { line: i + 1, column: 1 } };
      file.s[i] = count;
    });
    coverage.addFileCoverage(file);
  }

  addFile("ui/App.tsx", [1, 1, 1]);
  addFile("ui/components/Button.tsx", [0]);
  addFile("native.tsx", [0]);
  const markdown = coverageSummary(coverage);
  expect(markdown).toContain("| UI | 3 / 4 | 75%");
  expect(markdown).toContain("| Entry points | 0 / 1 | 0%");
  expect(markdown).toContain("| **All app code** | 3 / 5 | 60%");
  expect(markdown).not.toContain(resolve("src"));
});
