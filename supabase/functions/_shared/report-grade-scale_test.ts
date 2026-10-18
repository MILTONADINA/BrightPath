import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { letterForPercentage, parseGradeRanges } from "./report-grade-scale.ts";

Deno.test("INV-CONTRACT-006: the tenant's configured bands letter the mark", () => {
  // A school that awards A from 80 must not see 85 lettered B by a private
  // client ladder — the exact divergence INV-CONTRACT-006 exists for.
  const ranges = parseGradeRanges([
    { grade: "A", min_score: 80 },
    { grade: "B", min_score: 65 },
    { grade: "C", min_score: 50 },
    { grade: "F", min_score: 0 },
  ]);
  assertEquals(letterForPercentage(85, ranges), "A");
  assertEquals(letterForPercentage(80, ranges), "A");
  assertEquals(letterForPercentage(79.99, ranges), "B");
  assertEquals(letterForPercentage(0, ranges), "F");
});

Deno.test("a RETIRED band is never awarded, and is never the floor either", () => {
  const ranges = parseGradeRanges([
    { letter: "A", minScore: 90, is_active: false },
    { letter: "B", minScore: 70 },
    { letter: "E", minScore: 0, isActive: false },
    { letter: "D", minScore: 40 },
  ]);
  assertEquals(letterForPercentage(95, ranges), "B");
  assertEquals(letterForPercentage(10, ranges), "D");
});

Deno.test("an absent is_active flag means ACTIVE (legacy bands survive)", () => {
  const ranges = parseGradeRanges([{ letter: "P", min_score: 40 }]);
  assertEquals(letterForPercentage(41, ranges), "P");
});

Deno.test("no usable scale falls back to the backend's default ladder", () => {
  for (const empty of [null, undefined, {}, "[]", parseGradeRanges([])]) {
    const ranges = Array.isArray(empty) ? empty : parseGradeRanges(empty);
    assertEquals(letterForPercentage(90, ranges), "A");
    assertEquals(letterForPercentage(80, ranges), "B");
    assertEquals(letterForPercentage(70, ranges), "C");
    assertEquals(letterForPercentage(60, ranges), "D");
    assertEquals(letterForPercentage(50, ranges), "E");
    assertEquals(letterForPercentage(49.9, ranges), "F");
  }
});

Deno.test("a non-array grade_ranges JSON value is not a scale", () => {
  assertEquals(parseGradeRanges({ A: 90 }), null);
  assertEquals(parseGradeRanges("A>=90"), null);
  assertEquals(parseGradeRanges(null), null);
});
