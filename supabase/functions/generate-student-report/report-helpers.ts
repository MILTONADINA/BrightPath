// Pure helpers for generate-student-report. Extracted so the projections are
// unit-testable without the network/serve() shell.

import { summarizeWeightedSubjects } from "../_shared/weighted-subject-average.ts";

// `selectCallerRole` lived here: it ranked the caller's user_roles rows by
// hierarchy LEVEL and handed the highest to isReportPrivileged. Both are gone.
// A level is a ranking, not a capability — it let every money/ops role at or
// above rank 35 read any student's full academic record — and collapsing many
// rows to one also threw away the organization_id each row carries, which is
// what confines a school-scoped role to its own school. The gate now consumes
// the raw rows through hasReportCardStaffAccess (generate-report-card/
// report-card-authz.ts).

export interface StudentNameSource {
  first_name?: string | null;
  last_name?: string | null;
  profile?: { full_name?: string | null } | null;
}

// Name lives on the students row itself (first_name/last_name). The embedded
// `profiles` row only carries full_name/email (no first_name/last_name columns
// — embedding them PostgREST-42703'd and 404'd the whole report). Build from
// the student columns and fall back to the profile's full_name.
export function buildStudentName(student: StudentNameSource): string {
  const fromStudent = `${student.first_name || ""} ${student.last_name || ""}`
    .trim();
  return fromStudent || student.profile?.full_name || "";
}

export interface GradeRemarkSource {
  remarks?: string | null;
  entered_at?: string | null;
  subject?: { name?: string | null } | null;
  assessment?: { name?: string | null } | null;
}

export interface StudentRemark {
  subject: string;
  assessment: string;
  remark: string;
  date: string | null;
}

export interface AcademicGradeSource {
  subject_id?: string | null;
  marks_obtained?: string | number | null;
  percentage?: string | number | null;
  max_marks?: string | number | null;
  subject?: { name?: string | null } | null;
  assessment?: { weight?: string | number | null } | null;
}

export interface AcademicAverageSummary {
  overallAverage: number;
  subjects: Array<{
    subject: string;
    average: number;
    gradeCount: number;
  }>;
}

/**
 * INV-CONTRACT-006: this was the SAME defect the printed report card carried —
 * an unweighted mean over assessment rows where the backend
 * (`buildCardData`, backend/src/academic/report-cards/report-cards.helpers.ts)
 * takes Σ(percentage × weight) / Σweight per subject. Two assessments in one
 * subject, 50% at weight 70 and 100% at weight 30, were published as 75 where
 * the canonical score is 65, and a subject with more tests dragged the overall
 * average with it. The rule now comes from ../_shared/weighted-subject-average.ts
 * so the printed card and this JSON report cannot drift apart again
 * (INV-VERIFY-013).
 *
 * Grouping is by `subject_id` first, as the canonical helper does — two
 * subjects that share a display name are two subjects.
 *
 * The unusable-mark policy stays `"skip"`: this report has always EXCLUDED a
 * grade with neither a stored percentage nor usable marks/max_marks from its
 * counts, rather than scoring it 0.
 */
export function calculateAcademicAverages(
  grades: AcademicGradeSource[] | null | undefined,
): AcademicAverageSummary {
  const { subjects, overallAverage } = summarizeWeightedSubjects(
    (grades ?? []).map((grade) => {
      const name = grade.subject?.name;
      return {
        key: grade.subject_id ?? name ?? "Unknown",
        name: name || "Unknown",
        percentage: grade.percentage,
        marksObtained: grade.marks_obtained,
        maxMarks: grade.max_marks,
        weight: grade.assessment?.weight,
      };
    }),
    "skip",
  );

  return {
    overallAverage,
    subjects: subjects.map((subject) => ({
      subject: subject.subject,
      average: subject.score,
      gradeCount: subject.markCount,
    })),
  };
}

// There is NO `student_remarks` table — the old query PGRST205-failed silently
// and left the report's remarks permanently empty. Teacher remarks actually
// live on the `grades.remarks` column (already fetched with the grades). Project
// the grades that carry a non-empty remark into the report's remarks list — most
// recent first (by entered_at), capped at `limit`.
export function buildRemarks(
  grades: GradeRemarkSource[] | null | undefined,
  limit = 5,
): StudentRemark[] {
  return (grades ?? [])
    .filter((g) => typeof g.remarks === "string" && g.remarks.trim() !== "")
    .sort((a, b) => (b.entered_at ?? "").localeCompare(a.entered_at ?? ""))
    .slice(0, limit)
    .map((g) => ({
      subject: g.subject?.name ?? "Unknown",
      assessment: g.assessment?.name ?? "",
      remark: (g.remarks ?? "").trim(),
      date: g.entered_at ?? null,
    }));
}
