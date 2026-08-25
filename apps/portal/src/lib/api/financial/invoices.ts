/**
 * Financial API — Invoices & Fees
 */

import { backendApi } from '../backend-api-client';
import type {
  Invoice,
  InvoiceItem,
  CreateInvoiceInput,
  InvoiceCreatePayload,
  CreateFeeStructureInput,
  FeeStats,
  AcademicYear,
  BulkInvoiceInput,
  StudentFeeSearchResult,
  FinanceSummaryStats,
  Payment,
} from './types';
import { mapInvoiceRows, type RawInvoiceWireRow } from './invoice-row-mapper';
import { mapFeeStructureRow, type RawFeeStructureWireRow } from './fee-structure-row-mapper';
import { fetchAllStudentInvoiceRows } from './student-invoice-pages';
import { fetchInvoiceRows, type InvoiceListParams } from './invoice-list-pages';
import {
  toFeeStructureWirePayload,
  toFeeStructurePatchWirePayload,
  toInvoiceWirePayload,
  toNestedInvoiceWirePayload,
} from './money-wire';
import { normalizeCurrencyCode } from '@/lib/fee-currency';
import { exactMoneyRatioPercent, normalizeExactMoney } from '@/lib/exact-money';
import type { InvoiceExportRow } from '@/types/database';
import { fetchAllFeeStructures } from './fee-structure-pages';
import {
  summarizeBulkOutcomes,
  type BulkOperationResult,
} from '../bulk-operation-outcomes';
export { fetchStudentStatement } from './student-statement';
export { fetchStudentsForStatements } from './statement-students';
export { fetchStudentsListBasic } from './student-selectors';
export { fetchFinancialReportByTerm } from './term-report-pages';

/**
 * Create invoice for a student
 */
export async function createInvoice(input: CreateInvoiceInput, _userId: string) {
  // INV-MONEY-002: money leaves as exact decimal strings; @IsExactMoney 400s a number.
  const { data } = await backendApi.post<{ invoice: Invoice; items: InvoiceItem[] }>(
    '/finance/invoices',
    toNestedInvoiceWirePayload(input)
  );
  return data;
}

/**
 * Fetch invoices for a student
 */
export async function fetchStudentInvoices(studentId: string) {
  return mapInvoiceRows(await fetchInvoiceRows({ student_id: studentId }));
}

/**
 * Fetch detailed student statement (invoices + payments)
 */

/**
 * Get financial summary for a student
 */
export async function getStudentFinancialSummary(studentId: string) {
  const { data } = await backendApi.get<{
    invoices: Invoice[];
    payments: Payment[];
    summary: { totalInvoiced: number; totalPaid: number; balance: string };
  }>(`/finance/students/${studentId}/summary`);

  return {
    totalInvoiced: data.summary.totalInvoiced,
    totalPaid: data.summary.totalPaid,
    totalBalance: data.summary.balance,
    invoiceCount: data.invoices.length,
    paymentCount: data.payments.length,
  };
}

/**
 * Fetch fee structures for an academic year
 */
export async function fetchFeeStructures(academicYearId?: string, gradeLevelId?: string) {
  return fetchAllFeeStructures(academicYearId, gradeLevelId);
}

/**
 * Create fee structure
 */
export async function createFeeStructure(input: CreateFeeStructureInput) {
  // INV-MONEY-002: FinanceCreateFeeStructureDto.amount is @IsExactMoney — an exact
  // decimal string. A JSON number is rejected outright (400), so normalise here,
  // the single choke point every create path goes through.
  const { data } = await backendApi.post<RawFeeStructureWireRow>(
    '/finance/fee-structures',
    toFeeStructureWirePayload(input)
  );
  return mapFeeStructureRow(data);
}

/**
 * Update fee structure
 */
export async function updateFeeStructure(id: string, input: Partial<CreateFeeStructureInput>) {
  // FinanceUpdateFeeStructureDto.amount is @IsExactMoney (INV-MONEY-002).
  const { data } = await backendApi.patch<RawFeeStructureWireRow>(
    `/finance/fee-structures/${id}`,
    toFeeStructurePatchWirePayload(input)
  );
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
    currency?: string | null;
    totalInvoiced: string;
    totalCollected: string;
    totalPending: string;
    totalInvoices: number;
    paidCount: number;
    pendingCount: number;
    overdueCount: number;
  }>('/finance/stats');

  const totalInvoiced = normalizeExactMoney(data.totalInvoiced) ?? "0.00";
  const totalCollected = normalizeExactMoney(data.totalCollected) ?? "0.00";

  return {
    // The backend scopes the aggregate to ONE currency and names it. Carry
    // that unit through instead of dropping it: the caller cannot label a
    // KES/NGN/USD ledger correctly from the numbers alone, and the old
    // hardcoded "$" misstated every non-USD tenant's fees.
    currency: normalizeCurrencyCode(data.currency),
    totalInvoiced,
    totalCollected,
    totalOutstanding: normalizeExactMoney(data.totalPending) ?? "0.00",
    collectionRate: Math.round(exactMoneyRatioPercent(totalCollected, totalInvoiced) ?? 0),
    invoiceCount: data.totalInvoices || 0,
    paidInvoices: data.paidCount || 0,
    pendingInvoices: data.pendingCount || 0,
    overdueInvoices: data.overdueCount || 0,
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
  // Accepted for call-site symmetry; tenant scope is derived server-side from
  // the JWT and is never sent on the wire.
  _tenantId: string,
  // FinanceUpdateInvoiceDto deliberately exposes no money fields. Monetary
  // corrections use explicit ledger adjustment flows, never a generic PATCH.
  input: { due_date?: string; notes?: string }
) {
  await backendApi.patch(`/finance/invoices/${invoiceId}`, input);
}

export async function createInvoiceFromHook(
  input: InvoiceCreatePayload,
  // The hook passes the caller userId; the backend derives the actor from the
  // JWT, so it's accepted but unused here (kept for the hook's call signature).
  _userId?: string
): Promise<{ id?: string } & Record<string, unknown>> {
  // CreateInvoiceWithItemsDto: subtotal/discount_amount/total_amount and every
  // line item's amount/unit_price are @IsExactMoney (INV-MONEY-002).
  const { data } = await backendApi.post('/finance/invoices', toInvoiceWirePayload(input));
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
export async function fetchInvoices(params?: InvoiceListParams) {
  return mapInvoiceRows(await fetchInvoiceRows(params));
}

export async function fetchInvoicesForExport(params?: {
  fromDate?: string;
  toDate?: string;
}): Promise<InvoiceExportRow[]> {
  const { data } = await backendApi.get<InvoiceExportRow[]>('/finance/invoices/export', { params });
  return data;
}

export async function bulkGenerateInvoices(
  input: BulkInvoiceInput
): Promise<BulkOperationResult & { created: number }> {
  const { data } = await backendApi.post<{
    created: number;
    failed: number;
    errors: Array<{ studentId: string; error: string }>;
  }>(
    '/finance/invoices/bulk',
    input
  );
  if (data.failed > 0 && (data.errors ?? []).length === 0) {
    throw new Error('Bulk invoice response omitted failed student identities');
  }
  const result = summarizeBulkOutcomes(
    input.studentIds,
    new Map((data.errors ?? []).map((row) => [row.studentId, row.error])),
  );
  return { ...result, created: result.success };
}

export async function getInvoiceTenantId(invoiceId: string): Promise<string | null> {
  try {
    const { data } = await backendApi.get<{ tenant_id: string }>(
      `/finance/invoices/${invoiceId}/tenant`
    );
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
  const { data } = await backendApi.get<StudentFeeSearchResult[]>('/finance/students/search', {
    params: { q: searchTerm, limit },
  });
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

export async function fetchAcademicYears(): Promise<AcademicYear[]> {
  const { data } = await backendApi.get<AcademicYear[]>('/academic/years');
  return data;
}

/** Actual term identifiers consumed by GET /finance/reports/by-term. */
export async function fetchFinancialReportTerms(): Promise<AcademicYear[]> {
  const { data } = await backendApi.get<AcademicYear[]>('/academic/terms');
  return data;
}

/**
 * Fetch finance summary stats for dashboard
 */
export async function fetchFinanceSummaryStats(): Promise<FinanceSummaryStats> {
  const { data } = await backendApi.get<FinanceSummaryStats>('/finance/summary-stats');
  return data;
}
