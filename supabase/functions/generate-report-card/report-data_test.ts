import {
  assert,
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { requireGrades, summarizeGrades } from "./report-data.ts";

Deno.test("report-card averages normalized percentages, not incomparable raw marks", () => {
  const summary = summarizeGrades([
    {
      subject_id: "sub-math",
      marks_obtained: "40.00",
      max_marks: 50,
      percentage: "80.00",
      subjects: { name: "Mathematics" },
    },
    {
      subject_id: "sub-eng",
      marks_obtained: "80.00",
      max_marks: 100,
      percentage: "80.00",
      subjects: { name: "English" },
    },
  ]);

  assertEquals(summary.totalScore, 120);
  assertEquals(summary.averagePercentage, 80);
  assertEquals(summary.subjects.map((s) => s.subject), [
    "Mathematics",
    "English",
  ]);
});

Deno.test("INV-CONTRACT-006: subjects collapse to the backend's WEIGHTED mean", () => {
  // The finding's canonical case: Math 50% @ weight 70 and 100% @ weight 30,
  // plus English 70%. The unweighted row mean printed 73.3% over three rows
  // (two of them Math); buildCardData prints Math 65%, English 70%, overall
  // 67.5% over two rows.
  const summary = summarizeGrades([
    {
      subject_id: "sub-math",
      marks_obtained: "50.00",
      max_marks: 100,
      percentage: "50.00",
      subjects: { name: "Mathematics" },
      assessments: { weight: "70.00" },
    },
    {
      subject_id: "sub-math",
      marks_obtained: "100.00",
      max_marks: 100,
      percentage: "100.00",
      subjects: { name: "Mathematics" },
      assessments: { weight: "30.00" },
    },
    {
      subject_id: "sub-eng",
      marks_obtained: "70.00",
      max_marks: 100,
      percentage: "70.00",
      subjects: { name: "English" },
    },
  ]);

  assertEquals(summary.subjects.length, 2);
  assertEquals(summary.subjects[0], {
    subject: "Mathematics",
    score: 65,
    exactScore: 65,
    markCount: 2,
    remarks: "",
  });
  assertEquals(summary.subjects[1].subject, "English");
  assertEquals(summary.subjects[1].score, 70);
  assertEquals(summary.averagePercentage, 67.5);
  assertEquals(summary.totalScore, 220);
});

Deno.test("INV-CONTRACT-006: a missing assessment weight is ONE equal contribution", () => {
  const summary = summarizeGrades([
    {
      subject_id: "sub-sci",
      marks_obtained: "40.00",
      max_marks: 100,
      percentage: "40.00",
      subjects: { name: "Science" },
      assessments: { weight: null },
    },
    {
      subject_id: "sub-sci",
      marks_obtained: "60.00",
      max_marks: 100,
      percentage: "60.00",
      subjects: { name: "Science" },
      assessments: null,
    },
  ]);

  assertEquals(summary.subjects.length, 1);
  assertEquals(summary.subjects[0].score, 50);
  assertEquals(summary.averagePercentage, 50);
});

Deno.test("INV-CONTRACT-006: an explicit zero weight contributes nothing", () => {
  const summary = summarizeGrades([
    {
      subject_id: "sub-sci",
      marks_obtained: "40.00",
      max_marks: 100,
      percentage: "40.00",
      subjects: { name: "Science" },
      assessments: { weight: "0.00" },
    },
    {
      subject_id: "sub-sci",
      marks_obtained: "90.00",
      max_marks: 100,
      percentage: "90.00",
      subjects: { name: "Science" },
      assessments: { weight: "100.00" },
    },
  ]);

  assertEquals(summary.subjects[0].score, 90);

  // Every weight zero => the canonical helper scores the subject 0, never NaN.
  const allZero = summarizeGrades([
    {
      subject_id: "sub-sci",
      marks_obtained: "40.00",
      max_marks: 100,
      percentage: "40.00",
      subjects: { name: "Science" },
      assessments: { weight: "0" },
    },
  ]);
  assertEquals(allZero.subjects[0].score, 0);
  assertEquals(allZero.averagePercentage, 0);
});

Deno.test("@db.Decimal strings round half-up, not through binary floats", () => {
  // 64.225 exactly: Prisma.Decimal ROUND_HALF_UP prints 64.23; a float
  // `Math.round(64.225 * 100) / 100` prints 64.22.
  const summary = summarizeGrades([
    {
      subject_id: "sub-x",
      marks_obtained: "64.23",
      max_marks: 100,
      percentage: "64.23",
      subjects: { name: "Kiswahili" },
      assessments: { weight: "1.00" },
    },
    {
      subject_id: "sub-x",
      marks_obtained: "64.22",
      max_marks: 100,
      percentage: "64.22",
      subjects: { name: "Kiswahili" },
      assessments: { weight: "1.00" },
    },
  ]);
  assertEquals(summary.subjects[0].score, 64.23);
  assert(Math.abs(summary.subjects[0].exactScore - 64.225) < 1e-9);
});

Deno.test("a NULL generated percentage recovers marks/max_marks, not a zero", () => {
  const summary = summarizeGrades([
    {
      subject_id: "sub-y",
      marks_obtained: "45.00",
      max_marks: 50,
      percentage: null,
      subjects: { name: "History" },
    },
  ]);
  assertEquals(summary.subjects[0].score, 90);
});

Deno.test("PostgREST array embeds resolve to the same subject and weight", () => {
  const summary = summarizeGrades([
    {
      subject_id: null,
      marks_obtained: "80.00",
      max_marks: 100,
      percentage: "80.00",
      subjects: [{ name: "Geography" }],
      assessments: [{ weight: "2.00" }],
    },
    {
      subject_id: null,
      marks_obtained: "50.00",
      max_marks: 100,
      percentage: "50.00",
      subjects: [{ name: "Geography" }],
      assessments: [{ weight: "1.00" }],
    },
  ]);
  assertEquals(summary.subjects.length, 1);
  assertEquals(summary.subjects[0].subject, "Geography");
  assertEquals(summary.subjects[0].score, 70);
});

Deno.test("subject remarks are joined onto the collapsed row", () => {
  const summary = summarizeGrades([
    {
      subject_id: "sub-z",
      marks_obtained: "80.00",
      max_marks: 100,
      percentage: "80.00",
      remarks: "Good",
      subjects: { name: "Art" },
    },
    {
      subject_id: "sub-z",
      marks_obtained: "60.00",
      max_marks: 100,
      percentage: "60.00",
      remarks: "  ",
      subjects: { name: "Art" },
    },
    {
      subject_id: "sub-z",
      marks_obtained: "70.00",
      max_marks: 100,
      percentage: "70.00",
      remarks: "Improving",
      subjects: { name: "Art" },
    },
  ]);
  assertEquals(summary.subjects[0].remarks, "Good; Improving");
});

Deno.test("an empty term produces no subjects and a zero average", () => {
  assertEquals(summarizeGrades([]), {
    totalScore: 0,
    averagePercentage: 0,
    subjects: [],
  });
});

Deno.test("report-card query errors cannot masquerade as a successful empty grade set", () => {
  assertThrows(
    () => requireGrades(null, { message: "connection reset" }),
    Error,
    "Failed to load report-card grades",
  );
  assertEquals(requireGrades([], null), []);
});

Deno.test("INV-CONTRACT-006: the handler fetches the weight and prints one row per subject", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assert(
    source.includes("assessments!inner(term_id, status, weight)"),
    "the weighted mean needs assessments.weight in the projection",
  );
  assert(
    source.includes("subject_id,"),
    "grouping matches the backend on subject_id first",
  );
  assert(
    source.includes("grades: subjects.map((subject) => ({"),
    "the document must print the collapsed per-subject rows",
  );
  assertEquals(source.includes("grades: gradesList.map("), false);
});
