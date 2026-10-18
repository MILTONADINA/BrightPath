import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  roundHalfUpDiv,
  summarizeWeightedSubjects,
  toScaledDecimal,
} from "./weighted-subject-average.ts";

Deno.test("INV-CONTRACT-006: subjects collapse to the backend's WEIGHTED mean", () => {
  // The canonical case: Math 50% @ weight 70 and 100% @ weight 30, plus
  // English 70%. An unweighted row mean answers 73.3 over three rows;
  // buildCardData answers Math 65, English 70, overall 67.5 over two rows.
  const summary = summarizeWeightedSubjects([
    {
      key: "sub-math",
      name: "Mathematics",
      percentage: "50.00",
      weight: "70.00",
    },
    {
      key: "sub-math",
      name: "Mathematics",
      percentage: "100.00",
      weight: "30.00",
    },
    { key: "sub-eng", name: "English", percentage: "70.00" },
  ]);

  assertEquals(summary.subjects.length, 2);
  assertEquals(summary.subjects[0].subject, "Mathematics");
  assertEquals(summary.subjects[0].score, 65);
  assertEquals(summary.subjects[0].markCount, 2);
  assertEquals(summary.subjects[1].score, 70);
  assertEquals(summary.overallAverage, 67.5);
});

Deno.test("a missing weight is ONE equal contribution; an explicit 0 is none", () => {
  const equal = summarizeWeightedSubjects([
    { key: "s", name: "Science", percentage: "40.00", weight: null },
    { key: "s", name: "Science", percentage: "60.00" },
  ]);
  assertEquals(equal.subjects[0].score, 50);

  const zeroed = summarizeWeightedSubjects([
    { key: "s", name: "Science", percentage: "40.00", weight: "0.00" },
    { key: "s", name: "Science", percentage: "90.00", weight: "100.00" },
  ]);
  assertEquals(zeroed.subjects[0].score, 90);

  // Every weight zero => the canonical helper scores 0, never NaN.
  const allZero = summarizeWeightedSubjects([
    { key: "s", name: "Science", percentage: "40.00", weight: "0" },
  ]);
  assertEquals(allZero.subjects[0].score, 0);
  assertEquals(allZero.overallAverage, 0);
});

Deno.test("@db.Decimal strings round half-up, not through binary floats", () => {
  // The exact mean of 64.23 and 64.22 is 64.225. Prisma ROUND_HALF_UP prints
  // 64.23; `Math.round(64.225 * 100) / 100` prints 64.22.
  const summary = summarizeWeightedSubjects([
    { key: "k", name: "Kiswahili", percentage: "64.23", weight: "1.00" },
    { key: "k", name: "Kiswahili", percentage: "64.22", weight: "1.00" },
  ]);
  assertEquals(summary.subjects[0].score, 64.23);
  assert(Math.abs(summary.subjects[0].exactScore - 64.225) < 1e-9);
  assertEquals(Math.round(64.225 * 100) / 100, 64.22);
});

Deno.test("a NULL generated percentage is recovered from marks/max_marks", () => {
  const summary = summarizeWeightedSubjects([
    {
      key: "h",
      name: "History",
      percentage: null,
      marksObtained: "45.00",
      maxMarks: 50,
    },
  ]);
  assertEquals(summary.subjects[0].score, 90);
});

Deno.test("the unusable-mark policy is explicit: zero for the card, skip for the report", () => {
  const marks = [
    {
      key: "s",
      name: "Science",
      percentage: null,
      marksObtained: "30.00",
      maxMarks: 40,
    },
    {
      key: "s",
      name: "Science",
      percentage: null,
      marksObtained: "not-a-number",
      maxMarks: 0,
    },
  ];

  const skipped = summarizeWeightedSubjects(marks, "skip");
  assertEquals(skipped.subjects[0].score, 75);
  assertEquals(skipped.subjects[0].markCount, 1);

  const zeroed = summarizeWeightedSubjects(marks, "zero");
  assertEquals(zeroed.subjects[0].score, 37.5);
  assertEquals(zeroed.subjects[0].markCount, 2);

  // Skipping every mark drops the subject entirely rather than inventing a 0.
  assertEquals(
    summarizeWeightedSubjects([marks[1]], "skip"),
    { subjects: [], overallAverage: 0 },
  );
});

Deno.test("subjects group on the key, not the display name, and keep first-seen order", () => {
  const summary = summarizeWeightedSubjects([
    { key: "id-b", name: "Design", percentage: "40.00" },
    { key: "id-a", name: "Design", percentage: "80.00" },
    { key: "id-b", name: "Design", percentage: "60.00" },
  ]);
  assertEquals(summary.subjects.map((s) => s.score), [50, 80]);
  assertEquals(summary.overallAverage, 65);
});

Deno.test("remarks join in row order, blanks dropped", () => {
  const summary = summarizeWeightedSubjects([
    { key: "a", name: "Art", percentage: "80.00", remark: "Good" },
    { key: "a", name: "Art", percentage: "60.00", remark: "  " },
    { key: "a", name: "Art", percentage: "70.00", remark: "Improving" },
  ]);
  assertEquals(summary.subjects[0].remarks, "Good; Improving");
});

Deno.test("no marks produce no subjects and a zero average", () => {
  assertEquals(summarizeWeightedSubjects([]), {
    subjects: [],
    overallAverage: 0,
  });
});

Deno.test("Decimal parsing accepts strings, numbers and rejects junk", () => {
  assertEquals(toScaledDecimal("12.34"), 12340000n);
  assertEquals(toScaledDecimal(12.34), 12340000n);
  assertEquals(toScaledDecimal("-1.5"), -1500000n);
  assertEquals(toScaledDecimal("0"), 0n);
  assertEquals(toScaledDecimal(""), null);
  assertEquals(toScaledDecimal(null), null);
  assertEquals(toScaledDecimal("1e3"), null);
  assertEquals(toScaledDecimal(Number.NaN), null);
  assertEquals(toScaledDecimal(Number.POSITIVE_INFINITY), null);
});

Deno.test("half-up division rounds away from zero on a tie", () => {
  assertEquals(roundHalfUpDiv(5n, 2n), 3n);
  assertEquals(roundHalfUpDiv(-5n, 2n), -3n);
  assertEquals(roundHalfUpDiv(4n, 2n), 2n);
  assertEquals(roundHalfUpDiv(1n, 3n), 0n);
});
