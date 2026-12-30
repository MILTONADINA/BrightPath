/**
 * Payroll error discrimination (feature 29, cross-spec convention: clients
 * discriminate by `code`, never by HTTP status). Reads the canonical envelope
 * `{ error: { code, details } }` and the legacy top-level `{ code, ... }`.
 */
import type { PayrollInputIssue, PayrollRuleGap } from './payrollTypes';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export type PayrollErrorKind =
  | 'disabled'
  | 'denied'
  | 'not_found'
  | 'input_invalid'
  | 'rule_set_unavailable'
  | 'self_approval'
  | 'stale'
  | 'step_up'
  | 'state'
  | 'rate_limited'
  | 'key_reused'
  | 'below_committed'
  | 'parent_pending'
  | 'indeterminate'
  | 'evidence_required'
  | 'disclosure_missing'
  | 'provider_not_admitted'
  | 'offline'
  | 'unknown';

/** One table: code -> UI state. Anything not listed is `unknown` (generic alert). */
export const PAYROLL_CODE_KINDS: Readonly<Record<string, PayrollErrorKind>> = {
  'RELEASE.OPERATION.DISABLED': 'disabled',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'disabled',
  RELEASE_AUTHORITY_UNAVAILABLE: 'disabled',
  'payroll.capability_required': 'denied',
  'payroll.capability_missing': 'denied',
  FORBIDDEN: 'denied',
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  'OPERATION.NOT_PERMITTED': 'denied',
  NOT_FOUND: 'not_found',
  'payroll.input_invalid': 'input_invalid',
  'payroll.rule_set_unavailable': 'rule_set_unavailable',
  'payroll.self_approval_denied': 'self_approval',
  'payroll.approval_stale': 'stale',
  'payroll.step_up_required': 'step_up',
  'payroll.run_state_invalid': 'state',
  TOO_MANY_REQUESTS: 'rate_limited',
  'payroll.rate_limited': 'rate_limited',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: 'key_reused',
  'payroll.correction_below_committed': 'below_committed',
  'payroll.correction_parent_pending': 'parent_pending',
  IDEMPOTENCY_OUTCOME_INDETERMINATE: 'indeterminate',
  IDEMPOTENCY_IN_PROGRESS: 'indeterminate',
  // Reconciliation and aggregates (US-29.5, FR-017, FR-018, FR-028).
  'payroll.provider_evidence_required': 'evidence_required',
  'payroll.provider_evidence_unauthenticated': 'evidence_required',
  'payroll.provider_evidence_wrong_environment': 'evidence_required',
  'payroll.fact_scope_mismatch': 'evidence_required',
  'payroll.instruction_unknown': 'not_found',
  'payroll.provider_environment_not_admitted': 'provider_not_admitted',
  'payroll.aggregate_denied': 'denied',
  'payroll.disclosure_rule_missing': 'disclosure_missing',
};

export interface PayrollError {
  kind: PayrollErrorKind;
  code: string | null;
  correlationId: string | null;
  issues: PayrollInputIssue[];
  gaps: PayrollRuleGap[];
  manualRecovery: string | null;
  /** No answer, a 408 or a 5xx: a failed save may have been applied (INV-VERIFY-191). */
  outcomeUnknown?: boolean;
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

function pickArray<T>(...sources: Array<Rec | null>): T[] {
  for (const source of sources) {
    if (source && Array.isArray(source.issues)) return source.issues as T[];
  }
  return [];
}

function pickGaps(...sources: Array<Rec | null>): PayrollRuleGap[] {
  for (const source of sources) {
    if (source && Array.isArray(source.gaps)) return source.gaps as PayrollRuleGap[];
  }
  return [];
}

function headerValue(headers: unknown, name: string): string | null {
  if (!isRec(headers)) return null;
  const getter = (headers as { get?: unknown }).get;
  if (typeof getter === 'function') {
    const value = (getter as (n: string) => unknown).call(headers, name);
    if (typeof value === 'string' && value) return value;
  }
  const direct = headers[name] ?? headers[name.toLowerCase()];
  return typeof direct === 'string' && direct ? direct : null;
}

/** Codes of the payroll-scoped "this whole surface is off" family. */
export function isDisabledCode(code: string | null): boolean {
  return code !== null && PAYROLL_CODE_KINDS[code] === 'disabled';
}

export function parsePayrollError(error: unknown, isOnline = true): PayrollError {
  const err = isRec(error) ? error : {};
  const response = isRec(err.response) ? err.response : null;
  const config = isRec(err.config) ? err.config : null;
  const data = response && isRec(response.data) ? response.data : null;
  const envelope = data && isRec(data.error) ? data.error : null;
  const details = envelope && isRec(envelope.details) ? envelope.details : null;
  const rawCode = envelope?.code ?? data?.code;
  const code = typeof rawCode === 'string' && rawCode ? rawCode : null;
  const correlationId =
    headerValue(response?.headers, 'x-request-id') ??
    headerValue(config?.headers, 'X-Request-Id');
  let kind: PayrollErrorKind = code ? PAYROLL_CODE_KINDS[code] ?? 'unknown' : 'unknown';
  if (!response && (!isOnline || err.code === 'ERR_NETWORK')) kind = 'offline';
  const recovery = details?.manualRecovery ?? data?.manualRecovery;
  return {
    kind,
    code,
    correlationId,
    issues: pickArray<PayrollInputIssue>(details, data),
    gaps: pickGaps(details, data),
    manualRecovery: typeof recovery === 'string' ? recovery : null,
    outcomeUnknown: isSaveOutcomeUnknown(error),
  };
}

/**
 * Whether a failed effect must keep its intent id for the retry.
 *
 * The shared IdempotencyInterceptor promotes the key of any handler that
 * threw to INDETERMINATE, so a retry with the same key answers 409 instead of
 * running again. That is what a lost response, an unknown/5xx error or an
 * indeterminate outcome needs: the same key, so nothing is ever done twice.
 * A coded domain refusal (input invalid, stale, self-approval, step-up, ...)
 * proves the step was refused; the next attempt is a new intent with a new key,
 * otherwise "fix it and try again" would only replay the refusal.
 */
export function keepsIntent(error: PayrollError): boolean {
  return error.kind === 'unknown' || error.kind === 'offline' || error.kind === 'indeterminate';
}
