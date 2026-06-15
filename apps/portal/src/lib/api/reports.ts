/**
 * Reports & Analytics Service
 *
 * Generate various reports and analytics for the school.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { SubjectPerformance } from '@/types/common';

// ============================================
// Types
// ============================================

export interface AcademicPerformanceReport {
  totalStudents: number;
  averageGrade: number;
  topPerformers: Array<{
    studentId: string;
    studentName: string;
    averageScore: number;
  }>;
  subjectPerformance: Record<
    string,
    {
      averageScore: number;
      passRate: number;
    }
  >;
}

export interface AttendanceReport {
  totalDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  attendanceRate: number;
}

export interface FinancialReport {
  totalInvoiced: number;
  totalCollected: number;
  outstanding: number;
  collectionRate: number;
  byPaymentMethod: Record<string, number>;
}

export interface ReportTemplate {
  id: string;
  tenant_id: string;
  // R51-04: server-synthesized read-only field (no report_templates column +
  // omitted from the backend create DTO), so it is optional on the create input.
  organization_id?: string | null;
  name: string;
  description: string | null;
  report_type: 'finance' | 'academic' | 'attendance' | 'enrollment' | 'custom';
  query_config: unknown;
  visualization_config: unknown;
  filters: unknown;
  is_public: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface StudentReport {
  student: {
    name: string;
    class: string;
    admissionNumber: string;
  };
  attendance: {
    total: number;
    present: number;
    absent: number;
    rate: number;
  };
  academics: {
    overallAverage: number;
    totalAssessments: number;
    subjectPerformance: SubjectPerformance[];
  };
  generatedAt: string;
}

export interface StudentReportData {
  report: StudentReport;
}

export interface PDFGenerationResult {
  pdfUrl?: string;
  success?: boolean;
}

// ============================================
// Report Generation
// ============================================

/**
 * Generate academic performance report for a class
 */
export async function generateClassPerformanceReport(
  classId: string,
  termId: string
): Promise<AcademicPerformanceReport> {
  const { data } = await backendApi.get<AcademicPerformanceReport>(
    '/reports/academic/class-performance',
    { params: { classId, termId } }
  );
  return data;
}

/**
 * Generate attendance report for a student
 */
export async function generateStudentAttendanceReport(
  studentId: string,
  startDate: string,
  endDate: string
): Promise<AttendanceReport> {
  const { data } = await backendApi.get<AttendanceReport>(
    `/reports/attendance/student/${studentId}`,
    { params: { startDate, endDate } }
  );
  return data;
}

/**
 * Generate financial report
 */
export async function generateFinancialReport(
  _organizationId: string,
  startDate: string,
  endDate: string
): Promise<FinancialReport> {
  const { data } = await backendApi.get<FinancialReport>('/reports/finance/summary', {
    params: { startDate, endDate },
  });
  return data;
}

/**
 * Generate student report
 */
export async function generateStudentReport(
  studentId: string,
  termId?: string
): Promise<StudentReportData | null> {
  const { data } = await backendApi.get<StudentReportData | null>(
    `/reports/student/${studentId}`,
    { params: { termId } }
  );
  return data;
}

/**
 * Export data to CSV
 */
export function exportToCSV(data: Record<string, unknown>[], filename: string): void {
  if (data.length === 0) return;

  const headers = Object.keys(data[0]);
  const csvContent = [
    headers.join(','),
    ...data.map((row) =>
      headers
        .map((header) => {
          const value = row[header];
          return typeof value === 'string' && value.includes(',')
            ? `"${value}"`
            : String(value ?? '');
        })
        .join(',')
    ),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ============================================
// Report Templates
// ============================================

export async function fetchReportTemplates(
  _tenantId?: string
): Promise<ReportTemplate[]> {
  // No /reports/templates endpoint exists on the backend yet — degrade to an
  // empty list so the manager renders its empty state instead of crashing.
  try {
    const { data } = await backendApi.get<ReportTemplate[] | { data?: ReportTemplate[] }>(
      '/reports/templates',
    );
    if (Array.isArray(data)) return data;
    const inner = (data as { data?: ReportTemplate[] })?.data;
    return Array.isArray(inner) ? inner : [];
  } catch {
    return [];
  }
}

export async function createReportTemplate(
  templateData: Omit<
    ReportTemplate,
    'id' | 'created_at' | 'updated_at' | 'tenant_id' | 'created_by'
  >,
  _tenantId?: string,
  _createdBy?: string
): Promise<ReportTemplate> {
  const { data } = await backendApi.post<ReportTemplate>('/reports/templates', templateData);
  return data;
}

export async function updateReportTemplate(
  id: string,
  updates: Partial<
    Pick<
      ReportTemplate,
      'name' | 'description' | 'query_config' | 'visualization_config' | 'filters' | 'is_public'
    >
  >
): Promise<void> {
  await backendApi.patch(`/reports/templates/${id}`, updates);
}

export async function deleteReportTemplate(id: string): Promise<void> {
  await backendApi.delete(`/reports/templates/${id}`);
}

// ============================================
// PDF Generation
// ============================================

export async function generateSubscriptionInvoicePDF(
  invoiceId: string
): Promise<PDFGenerationResult> {
  const { data } = await backendApi.post<PDFGenerationResult>(
    '/reports/pdf/subscription-invoice',
    { invoiceId }
  );
  return data;
}

export async function generateAndEmailInvoicePDF(
  invoiceId: string,
  email: string
): Promise<PDFGenerationResult> {
  const { data } = await backendApi.post<PDFGenerationResult>(
    '/reports/pdf/subscription-invoice/email',
    { invoiceId, email }
  );
  return data;
}

// ============================================
// Additional Reports
// ============================================

export async function generateEnrollmentReport(
  academicYearId?: string
): Promise<{
  total: number;
  byGrade: Record<string, number>;
  byClass: Record<string, number>;
  trends: Array<{ month: string; count: number }>;
}> {
  const { data } = await backendApi.get<{
    total: number;
    byGrade: Record<string, number>;
    byClass: Record<string, number>;
    trends: Array<{ month: string; count: number }>;
  }>('/reports/enrollment', { params: { academicYearId } });
  return data;
}

export async function generateTeacherPerformanceReport(
  teacherId: string,
  termId?: string
): Promise<{
  classesCount: number;
  studentsCount: number;
  averageClassPerformance: number;
  attendanceRate: number;
}> {
  const { data } = await backendApi.get<{
    classesCount: number;
    studentsCount: number;
    averageClassPerformance: number;
    attendanceRate: number;
  }>(`/reports/teacher/${teacherId}/performance`, { params: { termId } });
  return data;
}
