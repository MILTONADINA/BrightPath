/**
 * Student Report Composition
 *
 * Compose one term-scoped report from the canonical official report-card route
 * and attendance bounded by that same term's dates. Both sources are required;
 * failures reject so callers cannot print invented or mixed-period values.
 */

import { backendApi } from './backendApi';
import { SubjectPerformance } from '@/types/common';
import type { StudentReport, StudentReportData } from './reports-types';

export interface ReportTerm {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
}

interface AttendanceStatsResponse {
  present?: number;
  absent?: number;
  late?: number;
  total?: number;
  attendanceRate?: number;
}

interface OfficialReportCardResponse {
  student: {
    first_name: string;
    last_name: string;
    admission_number: string;
    student_enrollments?: Array<{
      class_sections?: { id: string; name: string } | null;
    }>;
  };
  term: ReportTerm;
  generatedAt: string;
  subjects: Array<{
    subject: string | null;
    percentage: number | string;
    assessments: Array<{ assessment: string; marks: number; maxMarks: number }>;
  }>;
  summary: { average: number | string; subjectsCount: number };
}

export async function fetchReportTerms(): Promise<ReportTerm[]> {
  const { data } = await backendApi.get<ReportTerm[]>('/academic/terms');
  return data ?? [];
}

export async function generateStudentReport(
  studentId: string,
  termId?: string
): Promise<StudentReportData | null> {
  if (!termId) throw new Error('A term is required to generate a student report');

  const { data: card } = await backendApi.get<OfficialReportCardResponse>(
    `/grades/report-card/${studentId}`,
    { params: { termId } }
  );
  const { data: attendance } = await backendApi.get<AttendanceStatsResponse>(
    `/attendance/stats/student/${studentId}`,
    { params: { startDate: card.term.start_date, endDate: card.term.end_date } }
  );

  const subjectPerformance: SubjectPerformance[] = (card.subjects ?? []).map(
    (subject) => ({
      subject: subject.subject ?? 'Subject',
      average: Number(subject.percentage) || 0,
      total: subject.assessments.length,
      percentage: Number(subject.percentage) || 0,
    })
  );

  const totalAssessments = subjectPerformance.reduce((sum, subject) => sum + subject.total, 0);
  const present = Number(attendance?.present) || 0;
  const absent = Number(attendance?.absent) || 0;
  const total = Number(attendance?.total) || 0;
  const rate = total > 0 ? Math.round((present / total) * 1000) / 10 : 0;

  const fullName = `${card.student.first_name ?? ''} ${card.student.last_name ?? ''}`.trim();
  const className = card.student.student_enrollments?.[0]?.class_sections?.name ?? '';

  const report: StudentReport = {
    student: {
      name: fullName || 'Student',
      class: className,
      admissionNumber: card.student.admission_number ?? '',
    },
    term: { id: card.term.id, name: card.term.name },
    attendance: { total, present, absent, rate },
    academics: {
      overallAverage: Number(card.summary.average) || 0,
      totalAssessments,
      subjectPerformance,
    },
    generatedAt: card.generatedAt,
  };

  return { report };
}
