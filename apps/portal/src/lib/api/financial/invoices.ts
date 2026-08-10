/**
 * Financial API — Invoices & Fees
 */

import { backendApi } from '../backend-api-client';
import type {
  Invoice, InvoiceItem, CreateInvoiceInput, InvoiceCreatePayload,
  CreateFeeStructureInput, FeeStats, AcademicYear, BulkInvoiceInput,
  StudentFeeSearchResult, StudentBasicInfo, FinancialReportByTerm,
  FinanceSummaryStats, Payment,
} from './types';
import { mapInvoiceRows, type RawInvoiceWireRow } from './invoice-row-mapper';
import { mapFeeStructureRow, mapFeeStructureRows, type RawFeeStructureListWireRow, type RawFeeStructureWireRow } from './fee-structure-row-mapper';
import { fetchAllStudentInvoiceRows } from './student-invoice-pages';
export { fetchStudentStatement } from './student-statement';


/**
 * Create invoice for a student
 */
export async function createInvoice(input: CreateInvoiceInput, _userId: string) {
    const { data } = await backendApi.post<{ invoice: Invoice, items: InvoiceItem[] }>('/finance/invoices', input);
    return data;
}

/**
 * Fetch invoices for a student
 */
export async function fetchStudentInvoices(studentId: string) {
    const { data } = await backendApi.get<Invoice[]>('/finance/invoices', {
        params: { student_id: studentId }
    });
    return data;
}

/**
 * Fetch detailed student statement (invoices + payments)
 */

/**
 * Fetch students for statement generation
 */
export async function fetchStudentsForStatements(schoolId: string) {
    const { data } = await backendApi.get<{
        id: string;
        admission_number: string;
        profiles: { full_name: string; email: string; school_id: string }
    }[]>(`/finance/students/list-for-statements`, {
        params: { school_id: schoolId }
    });
    return data;
}

/**
 * Get financial summary for a student
 */
export async function getStudentFinancialSummary(studentId: string) {
    const { data } = await backendApi.get<{
        invoices: Invoice[];
        payments: Payment[];
        summary: { totalInvoiced: number; totalPaid: number; balance: number }
    }>(`/finance/students/${studentId}/summary`);

    return {
        totalInvoiced: data.summary.totalInvoiced,
        totalPaid: data.summary.totalPaid,
        totalBalance: data.summary.balance,
        invoiceCount: data.invoices.length,
        paymentCount: data.payments.length
    };
}

/**
 * Fetch fee structures for an academic year
 */
export async function fetchFeeStructures(academicYearId?: string, gradeLevelId?: string) {
    const { data } = await backendApi.get<RawFeeStructureListWireRow[]>('/finance/fee-structures', {
        params: { academic_year_id: academicYearId, grade_level_id: gradeLevelId }
    });
    return mapFeeStructureRows(data);
}

/**
 * Create fee structure
 */
export async function createFeeStructure(input: CreateFeeStructureInput) {
    const { data } = await backendApi.post<RawFeeStructureWireRow>('/finance/fee-structures', input);
    return mapFeeStructureRow(data);
}

/**
 * Update fee structure
 */
export async function updateFeeStructure(
    id: string,
    input: Partial<CreateFeeStructureInput>
) {
    const { data } = await backendApi.patch<RawFeeStructureWireRow>(`/finance/fee-structures/${id}`, input);
    return mapFeeStructureRow(data);
}

/**
 * Soft delete fee structure (set inactive)
 */
export async function deleteFeeStructure(id: string) {
    await backendApi.delete(`/finance/fee-structures/${id}`);
}

/**
 * Get overall fee statistics
 */
export async function getFeeStats(_tenantId: string): Promise<FeeStats> {
    const { data } = await backendApi.get<{
        totalInvoiced: number;
        totalCollected: number;
        totalPending: number;
        totalInvoices: number;
        paidCount: number;
        pendingCount: number;
        overdueCount: number;
    }>('/finance/stats');

    const totalInvoiced = data.totalInvoiced || 0;
    const totalCollected = data.totalCollected || 0;

    return {
        totalInvoiced,
        totalCollected,
        totalOutstanding: data.totalPending || 0,
        collectionRate: totalInvoiced > 0 ? Math.round((totalCollected / totalInvoiced) * 100) : 0,
        invoiceCount: data.totalInvoices || 0,
        paidInvoices: data.paidCount || 0,
        pendingInvoices: data.pendingCount || 0,
        overdueInvoices: data.overdueCount || 0
    };
}

/**
 * Cancel invoice
 */
export async function cancelInvoice(invoiceId: string, _tenantId?: string) {
    // Terminal cancel goes through the dedicated endpoint (fail-closes on
    // amount_paid). The generic PATCH deliberately rejects 'cancelled' via
    // @IsIn(PATCHABLE_INVOICE_STATUSES), so a PATCH here would 400.
    await backendApi.post(`/finance/invoices/${invoiceId}/cancel`);
}

/**
 * Update invoice
 */
export async function updateInvoice(
    invoiceId: string,
    tenantId: string,
    input: { due_date?: string; notes?: string; discount_amount?: number }
) {
    await backendApi.patch(`/finance/invoices/${invoiceId}`, input);
}

export async function createInvoiceFromHook(
  input: InvoiceCreatePayload,
  // The hook passes the caller userId; the backend derives the actor from the
  // JWT, so it's accepted but unused here (kept for the hook's call signature).
  _userId?: string,
): Promise<{ id?: string } & Record<string, unknown>> {
  const { data } = await backendApi.post('/finance/invoices', input);
  return data;
}

export async function fetchInvoiceById(invoiceId: string) {
  const { data } = await backendApi.get(`/finance/invoices/${invoiceId}`);
  return data;
}

/**
 * GET /finance/invoices. Names are the SNAKE_CASE ones InvoicesQueryDto
 * whitelists — the ValidationPipe uses forbidNonWhitelisted, so the camelCase
 * names declared before (studentId/fromDate/toDate) would 400. Tenant scope
 * comes from the JWT; never pass a tenant id.
 */
export async function fetchInvoices(params?: {
  status?: string;
  student_id?: string;
  start_date?: string;
  end_date?: string;
  term_id?: string;
  limit?: number;
}) {
  // Raw rows: column is `amount_paid`, portal type says `paid_amount`.
  const { data } = await backendApi.get<RawInvoiceWireRow[]>('/finance/invoices', { params });
  return mapInvoiceRows(data);
}

export async function fetchInvoicesForExport(params?: { fromDate?: string; toDate?: string }) {
  const { data } = await backendApi.get('/finance/invoices/export', { params });
  return data;
}

export async function bulkGenerateInvoices(input: BulkInvoiceInput): Promise<{ created: number; failed: number }> {
  const { data } = await backendApi.post<{ created: number; failed: number }>('/finance/invoices/bulk', input);
  return data;
}

export async function getInvoiceTenantId(invoiceId: string): Promise<string | null> {
  try {
    const { data } = await backendApi.get<{ tenant_id: string }>(`/finance/invoices/${invoiceId}/tenant`);
    return data?.tenant_id || null;
  } catch {
    return null;
  }
}

/**
 * Search students by name or admission number (for fee lookup)
 */
export async function searchStudentsForFees(
  searchTerm: string,
  limit = 10
): Promise<StudentFeeSearchResult[]> {
  const { data } = await backendApi.get<StudentFeeSearchResult[]>(
    '/finance/students/search',
    { params: { q: searchTerm, limit } }
  );
  return data;
}

/**
 * Fetch invoices for a student (with terms relation)
 */
export async function fetchStudentFeeInvoices(studentId: string) {
  const rows = await fetchAllStudentInvoiceRows<RawInvoiceWireRow>(studentId);
  return mapInvoiceRows(rows);
}

/**
 * Fetch invoice with student profile (for receipt emails)
 */
export async function fetchInvoiceStudentProfile(invoiceId: string) {
  const { data } = await backendApi.get(`/finance/invoices/${invoiceId}/student-profile`);
  return data;
}

/**
 * Fetch basic students list for invoice creation dropdowns
 */
export async function fetchStudentsListBasic(): Promise<StudentBasicInfo[]> {
  const { data } = await backendApi.get<StudentBasicInfo[]>(
    '/finance/students/list-basic'
  );
  return data;
}

/**
 * Fetch financial report data by term
 */
export async function fetchFinancialReportByTerm(
  termId: string
): Promise<FinancialReportByTerm> {
  const { data } = await backendApi.get<FinancialReportByTerm>(
    '/finance/reports/by-term',
    { params: { termId } }
  );
  return data;
}

/**
 * Fetch academic years for a specific school
 */
export async function fetchAcademicYearsBySchool(
  schoolId: string
): Promise<AcademicYear[]> {
  const { data } = await backendApi.get<AcademicYear[]>('/academic/years', {
    params: { schoolId },
  });
  return data;
}

export async function fetchAcademicYears(): Promise<AcademicYear[]> {
  const { data } = await backendApi.get<AcademicYear[]>('/academic/years');
  return data;
}

/**
 * Fetch finance summary stats for dashboard
 */
export async function fetchFinanceSummaryStats(): Promise<FinanceSummaryStats> {
  const { data } = await backendApi.get<FinanceSummaryStats>('/finance/summary-stats');
  return data;
}

export async function fetchInvoiceForPDF(invoiceId: string) {
  const { data } = await backendApi.get(`/finance/invoices/${invoiceId}/pdf-data`);
  return data;
}

export async function generateInvoicePDFViaEdge(invoiceId: string): Promise<string> {
  const { data } = await backendApi.post<{ url: string }>('/finance/invoices/pdf', { invoiceId });
  return data.url;
}
