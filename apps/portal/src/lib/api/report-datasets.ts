import { backendApi } from './backendApi';

export interface AttendanceStudentStat {
  studentId: string;
  studentName: string;
  totalDays: number;
  present: number;
  absent: number;
  late: number;
  rate: string;
}

export interface AttendanceReportData {
  totalStudents: number;
  totalRecords: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  attendanceRate: string;
  studentStats: AttendanceStudentStat[];
  profileMap: Record<string, string>;
}

export interface ClassPerformanceData {
  totalStudents: number;
  avgScore: string;
  passRate: string;
  highestScore: number | null;
  lowestScore: number | null;
  grades: Array<{
    id: string;
    percentage: string | null;
    marks_obtained: string;
    max_marks: number;
    student_id: string;
    assessment_id: string;
    score: number | null;
    assessments: {
      id: string;
      name: string;
      term_id: string | null;
      max_marks: number;
    } | null;
  }>;
  students: Array<{
    id: string;
    student_id: string;
    students: { id: string; profile_id: string | null };
  }>;
  profileMap: Record<string, string>;
}

export async function fetchAttendanceReport(params: {
  classSectionId: string;
  startDate: string;
  endDate: string;
}): Promise<AttendanceReportData> {
  const { data } = await backendApi.get<AttendanceReportData>(
    '/analytics/reports/attendance',
    { params },
  );
  return data;
}

export async function fetchClassPerformanceReport(params: {
  classSectionId: string;
  academicYearId: string;
}): Promise<ClassPerformanceData> {
  const { data } = await backendApi.get<ClassPerformanceData>(
    '/analytics/reports/class-performance',
    { params },
  );
  return data;
}
