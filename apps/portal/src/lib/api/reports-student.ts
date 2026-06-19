/**
 * Student Report Composition
 *
 * There is NO `GET /reports/student/:id` backend route (the only
 * `@Controller('reports')` is report-templates). Compose the student report from
 * the real, built, tenant-scoped + ParentChild-guarded endpoints instead:
 *   - GET /grades/student/:id/card        → subject averages + overall
 *   - GET /grades/student/:id (?termId)   → per-subject assessment counts
 *   - GET /attendance/stats/student/:id   → attendance totals
 *   - GET /students/:id                    → student identity
 * Each source degrades independently so a single empty/404 source still yields a
 * usable card rather than the misleading "No Report Available" empty state.
 */

import { backendApi } from './backendApi';
import { SubjectPerformance } from '@/types/common';
import type { StudentReport, StudentReportData } from './reports-types';

interface GradeCardResponse {
  subjects: Array<{ name: string; score: number; grade: string }>;
  overallAverage: number;
}

interface EnrichedGradeRow {
  subjects: { id: string; name: string; code: string } | null;
}

interface AttendanceStatsResponse {
  present?: number;
  absent?: number;
  late?: number;
  total?: number;
  attendanceRate?: number;
}

interface StudentIdentity {
  admission_number?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  class_name?: string | null;
  grade_level?: string | null;
}

export async function generateStudentReport(
  studentId: string,
  termId?: string
): Promise<StudentReportData | null> {
  // Grade card: subject averages + overall.
  const cardP = backendApi
    .get<GradeCardResponse>(`/grades/student/${studentId}/card`)
    .then((r) => r.data)
    .catch(() => ({ subjects: [], overallAverage: 0 }) as GradeCardResponse);

  // Enriched grade rows → per-subject assessment counts (UI shows "N assessments").
  const gradesP = backendApi
    .get<EnrichedGradeRow[]>(`/grades/student/${studentId}`, {
      params: { termId },
    })
    .then((r) => (Array.isArray(r.data) ? r.data : []))
    .catch(() => [] as EnrichedGradeRow[]);

  // Attendance totals for the report period.
  const attendanceP = backendApi
    .get<AttendanceStatsResponse>(`/attendance/stats/student/${studentId}`)
    .then((r) => r.data)
    .catch(() => null);

  // Student identity (name + admission number).
  const studentP = backendApi
    .get<StudentIdentity>(`/students/${studentId}`)
    .then((r) => r.data)
    .catch(() => null);

  const [card, grades, attendance, student] = await Promise.all([
    cardP,
    gradesP,
    attendanceP,
    studentP,
  ]);

  // Per-subject assessment counts grouped by subject name.
  const countBySubject = new Map<string, number>();
  for (const g of grades) {
    const name = g.subjects?.name ?? 'Subject';
    countBySubject.set(name, (countBySubject.get(name) ?? 0) + 1);
  }

  const subjectPerformance: SubjectPerformance[] = (card.subjects ?? []).map(
    (s) => ({
      subject: s.name,
      average: Number(s.score) || 0,
      total: countBySubject.get(s.name) ?? 0,
      percentage: Number(s.score) || 0,
    })
  );

  const totalAssessments = grades.length;
  const present = Number(attendance?.present) || 0;
  const absent = Number(attendance?.absent) || 0;
  const total = Number(attendance?.total) || 0;
  const rate = total > 0 ? Math.round((present / total) * 1000) / 10 : 0;

  const fullName =
    student?.full_name ??
    `${student?.first_name ?? ''} ${student?.last_name ?? ''}`.trim();

  const report: StudentReport = {
    student: {
      name: fullName || 'Student',
      class: student?.class_name ?? student?.grade_level ?? '',
      admissionNumber: student?.admission_number ?? '',
    },
    attendance: { total, present, absent, rate },
    academics: {
      overallAverage: Number(card.overallAverage) || 0,
      totalAssessments,
      subjectPerformance,
    },
    generatedAt: new Date().toISOString(),
  };

  return { report };
}
