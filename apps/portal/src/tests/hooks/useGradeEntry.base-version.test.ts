import { describe, it, expect } from "vitest";
import { buildGradesToSave, toGradeData } from "@/hooks/useGradeEntry/helpers";

// BP-GRADE-DRAFT-001 (CTO answer 1, FR-004): a draft save of an existing grade
// names the version the teacher read (the grade updated_at) as base_version. A
// first draft for a learner with no saved grade carries no base.
const ASSESSMENT = {
  id: "a1",
  subject_id: "s1",
  class_id: "c1",
  term_id: "t1",
  max_marks: 100,
};
const SAVED_AT = "2026-11-09T10:00:00.000Z";

describe("draft save sends the version it read (BP-GRADE-DRAFT-001)", () => {
  it("carries the saved grade's updated_at as base_version", () => {
    const cell = toGradeData({
      student_id: "st1",
      marks_obtained: "40.00",
      letter_grade: "D",
      updated_at: SAVED_AT,
    } as never);

    const rows = buildGradesToSave("a1", { st1: cell }, ASSESSMENT);

    expect(rows).toHaveLength(1);
    expect(rows[0].base_version).toBe(SAVED_AT);
  });

  it("sends no base_version for a first draft with no saved grade", () => {
    const rows = buildGradesToSave(
      "a1",
      { st2: { score: 55, grade: "", remarks: "" } },
      ASSESSMENT,
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]).not.toHaveProperty("base_version");
  });

  it("a blank cell for a learner with no saved grade has no version to send", () => {
    expect(toGradeData(undefined).baseVersion).toBeUndefined();
  });
});
