/**
 * Reports & Analytics Service
 *
 * Generate various reports and analytics for the school.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { neutralizeSpreadsheetValue } from '@/lib/spreadsheet-safe';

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

// StudentReport / StudentReportData are defined in ./reports-types and
// re-exported below; generateStudentReport lives in ./reports-student.
export type { StudentReport, StudentReportData } from './reports-types';
export { generateStudentReport } from './reports-student';

export interface PDFGenerationResult {
  /** Base64 data-url returned by the backend ({ url }). */
  url?: string;
  /** Legacy alias kept for older consumers; mirrors `url`. */
  pdfUrl?: string;
  success?: boolean;
}

export interface InvoiceEmailResult {
  sent: boolean;
  message?: string;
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
          const value = neutralizeSpreadsheetValue(row[header]);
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

/**
 * Generate a subscription-invoice PDF.
 *
 * Backend: GET /finance/subscription-invoices/:id/pdf -> { url } (a base64
 * `data:application/pdf;...` url) or null when the invoice/tenant is missing.
 * We normalize that into PDFGenerationResult (url + legacy pdfUrl alias) so the
 * consuming hook can trigger a client-side download.
 */
export async function generateSubscriptionInvoicePDF(
  invoiceId: string
): Promise<PDFGenerationResult> {
  const { data } = await backendApi.get<{ url?: string } | null>(
    `/finance/subscription-invoices/${invoiceId}/pdf`
  );
  const url = data?.url;
  return { url, pdfUrl: url };
}

/**
 * Re-email a subscription invoice to the tenant's billing contact.
 *
 * Backend: POST /finance/subscription-invoices/:id/resend -> { sent, message? }.
 * The recipient is derived server-side from the tenant's billing email, so no
 * email is sent in the request body.
 */
export async function generateAndEmailInvoicePDF(
  invoiceId: string
): Promise<InvoiceEmailResult> {
  const { data } = await backendApi.post<InvoiceEmailResult>(
    `/finance/subscription-invoices/${invoiceId}/resend`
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
