/**
 * Payroll reconciliation, recovery and aggregate calls (feature 29: US-29.5,
 * FR-017, FR-018, FR-028). NestJS backend only, through `backendApi`.
 *
 * Shapes mirror the backend exactly:
 * - GET  /payroll/runs/:runId/recovery/instructions (payroll-recovery.service.ts)
 * - POST /payroll/payment-reconciliations (PayrollReconciliationDto,
 *   payroll-reconciliation.service.ts)
 * - GET  /payroll/runs/:runId/aggregates?purpose= (PayrollAggregateQueryDto,
 *   payroll-privacy.ts AggregateOutcome; DENIED/REFUSED arrive as 403/422)
 *
 * Intent: the reconciliation DTO names its replay key `reconciliationId`
 * (the README intent_id). The global ValidationPipe forbids unknown fields,
 * so the body carries no `intentId`; the same caller-held id goes in the
 * `Idempotency-Key` header and the `reconciliationId` body field, one id per
 * user intent, reused on retry.
 */
import { backendApi } from '@/lib/api/backendApi';
import type { PayrollPaymentState } from './payrollTypes';

/** The only purpose the portal ever requests aggregates for (FR-028). */
export const PAYROLL_AGGREGATE_PURPOSE = 'payroll';

export type PayrollReconcileOutcome = 'SETTLED' | 'RETURNED';
export const PAYROLL_RECONCILE_OUTCOMES: readonly PayrollReconcileOutcome[] = ['SETTLED', 'RETURNED'];

/** Mirrors the DTO: max 128 characters and no "|" (the backend key separator). */
export const PAYROLL_EVIDENCE_ID_PATTERN = /^[^|]{1,128}$/;

export interface PayrollRecoveryInstruction {
  instructionId: string;
  employeeId: string;
  /** Exact decimal string; never a JS number. */
  amount: string;
  currency: string;
  /** Typed as string: an unknown future state is never treated as settled. */
  state: PayrollPaymentState | string;
}

export interface PayrollRecoveryInstructions {
  runId: string;
  instructions: PayrollRecoveryInstruction[];
}

export interface PayrollReconciliationInput {
  /** Caller-held intent id, reused on retry of the same reconciliation. */
  reconciliationId: string;
  runId: string;
  instructionId: string;
  /** Authenticated payroll_provider_evidence row the user cites. */
  providerEvidenceId: string;
  outcome: PayrollReconcileOutcome;
}

export interface PayrollReconciliationResponse {
  instructionId: string;
  replay: boolean;
  state: PayrollPaymentState | string;
}

/** OK carries per-currency totals; SUPPRESSED carries no figure at all. */
export type PayrollAggregateResponse =
  | { status: 'OK'; totals: Record<string, string>; employeeCount: number }
  | { status: 'SUPPRESSED'; reason: 'SMALL_COHORT' };

const seg = (value: string) => encodeURIComponent(value);

function readHeaders(): Record<string, string> {
  return { 'X-Request-Id': crypto.randomUUID() };
}

export async function listRecoveryInstructions(runId: string): Promise<PayrollRecoveryInstructions> {
  const { data } = await backendApi.get<PayrollRecoveryInstructions>(
    `/payroll/runs/${seg(runId)}/recovery/instructions`,
    { headers: readHeaders() },
  );
  return {
    runId: typeof data?.runId === 'string' ? data.runId : runId,
    instructions: Array.isArray(data?.instructions) ? data.instructions : [],
  };
}

export async function recordPayrollReconciliation(
  input: PayrollReconciliationInput,
): Promise<PayrollReconciliationResponse> {
  const { data } = await backendApi.post<PayrollReconciliationResponse>(
    '/payroll/payment-reconciliations',
    {
      reconciliationId: input.reconciliationId,
      runId: input.runId,
      instructionId: input.instructionId,
      providerEvidenceId: input.providerEvidenceId,
      outcome: input.outcome,
    },
    {
      headers: {
        'Idempotency-Key': input.reconciliationId,
        'X-Request-Id': crypto.randomUUID(),
      },
    },
  );
  return data;
}

/** Normalises the aggregate: anything not a well-formed OK is treated as suppressed. */
export async function getPayrollAggregates(
  runId: string,
  purpose: typeof PAYROLL_AGGREGATE_PURPOSE = PAYROLL_AGGREGATE_PURPOSE,
): Promise<PayrollAggregateResponse> {
  const { data } = await backendApi.get<PayrollAggregateResponse>(
    `/payroll/runs/${seg(runId)}/aggregates`,
    { params: { purpose }, headers: readHeaders() },
  );
  if (
    data?.status === 'OK' &&
    data.totals !== null &&
    typeof data.totals === 'object' &&
    typeof data.employeeCount === 'number'
  ) {
    return { status: 'OK', totals: data.totals, employeeCount: data.employeeCount };
  }
  return { status: 'SUPPRESSED', reason: 'SMALL_COHORT' };
}
