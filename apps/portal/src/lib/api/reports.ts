/**
 * Reports & Analytics Service
 *
 * Generate various reports and analytics for the school.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { neutralizeSpreadsheetValue } from '@/lib/spreadsheet-safe';
import { normalizeExactMoney } from '@/lib/exact-money';
import { cohortExportsBuildEnabled } from '@/lib/cohort-exports/flag';
import {
  clientExportSourceFor,
  routeClientExportToServerJob,
} from '@/lib/cohort-exports/client-export-gate';

// ============================================
// Types
// ============================================

export interface AttendanceReport {
  totalDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  attendanceRate: number;
}

export interface FinancialReport {
  currency: string | null;
  totalInvoiced: string;
  totalCollected: string;
  totalPending: string;
  totalInvoices: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
}

function decodeFinancialReport(data: unknown): FinancialReport {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Invalid financial report response');
  }
  const row = data as Record<string, unknown>;
  for (const field of ['totalInvoiced', 'totalCollected', 'totalPending'] as const) {
    const amount = row[field];
    if (typeof amount !== 'string' || normalizeExactMoney(amount) !== amount) {
      throw new Error(`Invalid financial report ${field}`);
    }
  }
  return row as unknown as FinancialReport;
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
export { fetchReportTerms, generateStudentReport } from './reports-student';
export type { ReportTerm } from './reports-student';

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
 * Generate the actor-, school-, and date-scoped invoice summary.
 *
 * This type intentionally mirrors GET /finance/summary. Collection rate and
 * payment-method breakdowns are not returned by that endpoint and must not be
 * invented by the client contract.
 */
export async function generateFinancialReport(
  organizationId: string,
  startDate: string,
  endDate: string
): Promise<FinancialReport> {
  // INV-TENANCY-003: the organization this report is headed by travels with
  // the request. The backend validates actor access and applies the same school
  // and invoice issue-date cohort to every sum and count.
  const { data } = await backendApi.get<unknown>('/finance/summary', {
    params: { organizationId, startDate, endDate },
  });
  return decodeFinancialReport(data);
}

/**
 * Export data to CSV
 *
 * FR-008 choke point: with the cohort-export flag ON the browser never builds this
 * file (server request or refusal). Flag OFF: synchronous and unchanged.
 */
export function exportToCSV(
  data: Record<string, unknown>[],
  filename: string,
): void | Promise<void> {
  if (cohortExportsBuildEnabled()) {
    return routeClientExportToServerJob(clientExportSourceFor(filename)).then((routed) => {
      if (!routed) buildCsvFile(data, filename);
    });
  }
  buildCsvFile(data, filename);
}

function buildCsvFile(data: Record<string, unknown>[], filename: string): void {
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
  const { data } = await backendApi.get<ReportTemplate[] | { data?: ReportTemplate[] }>(
    '/reports/templates',
  );
  if (Array.isArray(data)) return data;
  const inner = (data as { data?: ReportTemplate[] })?.data;
  return Array.isArray(inner) ? inner : [];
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
  invoiceId: string,
  sendOperationId: string,
): Promise<InvoiceEmailResult> {
  const { data } = await backendApi.post<InvoiceEmailResult>(
    `/finance/subscription-invoices/${invoiceId}/resend`,
    undefined,
    {
      headers: {
        'idempotency-key': `subscription-invoice:${invoiceId}:${sendOperationId}`,
      },
    },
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
