import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  requireGrades,
  summarizeGrades,
} from "./report-data.ts";

Deno.test("report-card averages normalized percentages, not incomparable raw marks", () => {
  const summary = summarizeGrades([
    { marks_obtained: "40.00", max_marks: 50, percentage: "80.00" },
    { marks_obtained: "80.00", max_marks: 100, percentage: "80.00" },
  ]);

  assertEquals(summary, { totalScore: 120, averagePercentage: 80 });
});

Deno.test("report-card query errors cannot masquerade as a successful empty grade set", () => {
  assertThrows(
    () => requireGrades(null, { message: "connection reset" }),
    Error,
    "Failed to load report-card grades",
  );
  assertEquals(requireGrades([], null), []);
});
