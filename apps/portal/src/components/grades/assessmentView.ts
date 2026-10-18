import type { Assessment } from "@/lib/api/grades";

/** Canonical relation IDs returned by GET /assessments. */
export function assessmentClassId(assessment: Assessment): string | null {
  return assessment.class_section_id ?? assessment.class_id ?? assessment.classes?.id ?? null;
}

export function assessmentSubjectId(assessment: Assessment): string | null {
  return assessment.subject_id ?? assessment.subjects?.id ?? null;
}

export function gradeEntryPath(assessment: Assessment): string | null {
  const classId = assessmentClassId(assessment);
  const subjectId = assessmentSubjectId(assessment);
  if (!classId || !subjectId) return null;
  return `/teacher/grade-entry/${encodeURIComponent(assessment.id)}?class=${encodeURIComponent(classId)}&subject=${encodeURIComponent(subjectId)}`;
}

export function gradeEntryUnavailableReason(assessment: Assessment): string | null {
  const missing = [
    !assessmentClassId(assessment) && "class",
    !assessmentSubjectId(assessment) && "subject",
  ].filter(Boolean);
  return missing.length
    ? `Grade entry unavailable: this assessment has no ${missing.join(" or ")} assignment.`
    : null;
}
