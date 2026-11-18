/**
 * Payroll API calls (feature 29). NestJS backend only, through `backendApi`;
 * no Supabase client and no provider token.
 *
 * Every effectful call sends the `Idempotency-Key` header AND the body intent
 * id, both carrying the same caller-held id (one id per user intent, reused on
 * retry). On the wire the body field is `intentId`: every payroll DTO that
 * declares the README `intent_id` names it `intentId`, and the global
 * ValidationPipe (forbidNonWhitelisted) would reject a snake_case field.
 * Routes with no body DTO yet (calculations, approvals, correction approval)
 * receive the same field so a later DTO needs no client change.
 *
 * Every call also sends an `X-Request-Id` that the backend logging interceptor
 * honours, so the error alert can show a correlation id.
 */
import { backendApi } from '@/lib/api/backendApi';
import type {
  PayrollApprovalResponse,
  PayrollBankExport,
  PayrollCalculationResponse,
  PayrollCorrectionKind,
  PayrollCorrectionResponse,
  PayrollPaymentSummary,
  PayrollPayslip,
  PayrollPayslipIssueResponse,
  PayrollPayslipPage,
  PayrollRunDetail,
  PayrollRunPage,
} from './payrollTypes';

/** Max page size for payroll lists (CLAUDE.md: paginate at most 100). */
export const PAYROLL_PAGE_SIZE_MAX = 100;
export const PAYROLL_PAGE_SIZE_DEFAULT = 25;
export const PAYROLL_BANK_FILE_PURPOSE = 'payroll.bank_file';

/** Body intent key per effectful operation (see file header). */
export const PAYROLL_INTENT_BODY_KEY = {
  calculate: 'intentId',
  approve: 'intentId',
  issuePayslips: 'intentId',
  generateBankExport: 'intentId',
  initiatePayment: 'intentId',
  correct: 'intentId',
  approveCorrection: 'intentId',
} as const;

export type PayrollEffectOperation = keyof typeof PAYROLL_INTENT_BODY_KEY;

function newRequestId(): string {
  return crypto.randomUUID();
}

function readHeaders(): Record<string, string> {
  return { 'X-Request-Id': newRequestId() };
}

function effectHeaders(intentId: string): Record<string, string> {
  return { 'Idempotency-Key': intentId, 'X-Request-Id': newRequestId() };
}

function effectBody(
  operation: PayrollEffectOperation,
  intentId: string,
  rest: Record<string, unknown> = {},
): Record<string, unknown> {
  return { ...rest, [PAYROLL_INTENT_BODY_KEY[operation]]: intentId };
}

const seg = (value: string) => encodeURIComponent(value);

/** GET /payroll/runs accepts only cursor, limit and organizationId (no status filter). */
export interface PayrollRunListQuery {
  cursor?: string | null;
  limit?: number;
}

function pageParams(query: { cursor?: string | null; limit?: number }): Record<string, string | number> {
  const limit = Math.min(Math.max(query.limit ?? PAYROLL_PAGE_SIZE_DEFAULT, 1), PAYROLL_PAGE_SIZE_MAX);
  const params: Record<string, string | number> = { limit };
  if (query.cursor) params.cursor = query.cursor;
  return params;
}

export async function listPayrollRuns(query: PayrollRunListQuery): Promise<PayrollRunPage> {
  const params = pageParams(query);
  const { data } = await backendApi.get<PayrollRunPage>('/payroll/runs', {
    params,
    headers: readHeaders(),
  });
  return {
    items: Array.isArray(data?.items) ? data.items.slice(0, PAYROLL_PAGE_SIZE_MAX) : [],
    nextCursor: typeof data?.nextCursor === 'string' ? data.nextCursor : null,
  };
}

export async function getPayrollRun(runId: string): Promise<PayrollRunDetail> {
  const { data } = await backendApi.get<PayrollRunDetail>(`/payroll/runs/${seg(runId)}`, {
    headers: readHeaders(),
  });
  return data;
}

export async function calculatePayrollRun(runId: string, intentId: string): Promise<PayrollCalculationResponse> {
  const { data } = await backendApi.post<PayrollCalculationResponse>(
    `/payroll/runs/${seg(runId)}/calculations`,
    effectBody('calculate', intentId),
    { headers: effectHeaders(intentId) },
  );
  return data;
}

export interface PayrollApprovalInput {
  runId: string;
  intentId: string;
  /** The hashes the approver reviewed; the backend must refuse any mismatch. */
  cohortDigest: string;
  calculationDigest: string;
}

export async function approvePayrollRun(input: PayrollApprovalInput): Promise<PayrollApprovalResponse> {
  const { data } = await backendApi.post<PayrollApprovalResponse>(
    `/payroll/runs/${seg(input.runId)}/approvals`,
    effectBody('approve', input.intentId, {
      cohortDigest: input.cohortDigest,
      calculationDigest: input.calculationDigest,
    }),
    { headers: effectHeaders(input.intentId) },
  );
  return data;
}

export async function issuePayrollPayslips(runId: string, intentId: string): Promise<PayrollPayslipIssueResponse> {
  const { data } = await backendApi.post<PayrollPayslipIssueResponse>(
    `/payroll/runs/${seg(runId)}/payslips`,
    effectBody('issuePayslips', intentId),
    { headers: effectHeaders(intentId) },
  );
  return { payslips: Array.isArray(data?.payslips) ? data.payslips : [] };
}

/** Existing route: payslip for one employee of one run (own data or payroll grant). */
export async function getRunEmployeePayslip(runId: string, employeeId: string): Promise<PayrollPayslip> {
  const { data } = await backendApi.get<PayrollPayslip>(
    `/payroll/runs/${seg(runId)}/employees/${seg(employeeId)}/payslip`,
    { headers: readHeaders() },
  );
  return data;
}

/** "My payslips": own approved payslips, newest first, keyset paged (max 100). */
export async function listOwnPayslips(query: { cursor?: string | null; limit?: number }): Promise<PayrollPayslipPage> {
  const { data } = await backendApi.get<PayrollPayslipPage>('/payroll/payslips', {
    params: pageParams(query),
    headers: readHeaders(),
  });
  return {
    items: Array.isArray(data?.items) ? data.items.slice(0, PAYROLL_PAGE_SIZE_MAX) : [],
    nextCursor: typeof data?.nextCursor === 'string' ? data.nextCursor : null,
  };
}

/** Spec-table route: read one payslip by id (relationship-scoped, 404 otherwise). */
export async function getPayslip(payslipId: string): Promise<PayrollPayslip> {
  const { data } = await backendApi.get<PayrollPayslip>(`/payroll/payslips/${seg(payslipId)}`, {
    headers: readHeaders(),
  });
  return data;
}

export async function generatePayrollBankExport(runId: string, intentId: string): Promise<PayrollBankExport> {
  const { data } = await backendApi.post<PayrollBankExport>(
    `/payroll/runs/${seg(runId)}/bank-exports`,
    effectBody('generateBankExport', intentId),
    { headers: effectHeaders(intentId) },
  );
  return data;
}

/** Separate, re-authorised retrieval of the bank-file bytes (FR-004). Read only; never marks paid. */
export async function retrievePayrollBankExport(
  runId: string,
  exportId: string,
): Promise<PayrollBankExport & { bytes: string }> {
  const { data } = await backendApi.get<PayrollBankExport & { bytes: string }>(
    `/payroll/runs/${seg(runId)}/bank-exports/${seg(exportId)}`,
    { params: { purpose: PAYROLL_BANK_FILE_PURPOSE }, headers: readHeaders() },
  );
  return data;
}

export async function initiatePayrollPayment(
  runId: string,
  intentId: string,
): Promise<{ created: number; instructions: number }> {
  const { data } = await backendApi.post<{ created: number; instructions: number }>(
    `/payroll/runs/${seg(runId)}/instructions`,
    effectBody('initiatePayment', intentId),
    { headers: effectHeaders(intentId) },
  );
  return data;
}

export async function getPayrollPaymentSummary(runId: string): Promise<PayrollPaymentSummary> {
  const { data } = await backendApi.get<PayrollPaymentSummary>(
    `/payroll/runs/${seg(runId)}/payment-summary`,
    { headers: readHeaders() },
  );
  return {
    currencies: Array.isArray(data?.currencies) ? data.currencies : [],
    unresolved: Array.isArray(data?.unresolved) ? data.unresolved : [],
    instructions: Array.isArray(data?.instructions) ? data.instructions : [],
  };
}

export interface PayrollCorrectionInput {
  runId: string;
  intentId: string;
  kind: PayrollCorrectionKind;
  /** Exact signed decimal string; never a JS number. */
  deltaNet: string;
}

export async function correctPayrollRun(input: PayrollCorrectionInput): Promise<PayrollCorrectionResponse> {
  const { data } = await backendApi.post<PayrollCorrectionResponse>(
    `/payroll/runs/${seg(input.runId)}/corrections`,
    effectBody('correct', input.intentId, { kind: input.kind, deltaNet: input.deltaNet }),
    { headers: effectHeaders(input.intentId) },
  );
  return data;
}

export async function approvePayrollCorrection(
  runId: string,
  correctionId: string,
  intentId: string,
): Promise<PayrollCorrectionResponse> {
  const { data } = await backendApi.post<PayrollCorrectionResponse>(
    `/payroll/runs/${seg(runId)}/corrections/${seg(correctionId)}/approval`,
    effectBody('approveCorrection', intentId),
    { headers: effectHeaders(intentId) },
  );
  return data;
}
