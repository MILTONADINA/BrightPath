/**
 * Feature 40 FR-010: classify provider/payment outcomes on admin finance
 * screens. An outcome the client cannot prove (UX.OUTCOME.RECONCILE_REQUIRED,
 * a CHECK_STATUS next action, a sent-but-unanswered request, or a provider
 * status the record itself calls unknown) becomes "check status by the
 * original reference" only. Nothing here offers a retry or charge-again.
 */
import axios from 'axios';
import { backendApi } from '@/lib/api/backendApi';
import {
  isAmbiguousTransportFailure,
  toUxErrorEnvelope,
  UX_RECONCILE_REQUIRED,
  type UxReconcileResult,
} from '@/lib/ux/ux-effect-confirmation';

/** Provider statuses that state the outcome is not known yet. */
export const UX_UNKNOWN_PROVIDER_STATUSES: ReadonlySet<string> = new Set([
  'unknown',
  'timeout',
  'timed_out',
  'indeterminate',
  'outcome_unknown',
  'reconcile_required',
  'reconciliation_required',
]);
const CONFIRMED_STATUSES: ReadonlySet<string> = new Set(['completed', 'paid', 'succeeded', 'success', 'settled']);
const NOT_APPLIED_STATUSES: ReadonlySet<string> = new Set(['failed', 'cancelled', 'canceled', 'rejected', 'declined', 'expired', 'reversed']);

export function isUnknownProviderStatus(status: unknown): boolean {
  return typeof status === 'string' && UX_UNKNOWN_PROVIDER_STATUSES.has(status.toLowerCase());
}

/** Map a payment projection to a reconcile result; null means "cannot say". */
export function mapPaymentStatusToReconcile(projection: unknown): UxReconcileResult | null {
  if (typeof projection !== 'object' || projection === null) return null;
  const raw = (projection as { status?: unknown }).status;
  if (typeof raw !== 'string') return null;
  const status = raw.toLowerCase();
  if (CONFIRMED_STATUSES.has(status)) return 'CONFIRMED';
  if (NOT_APPLIED_STATUSES.has(status)) return 'NOT_APPLIED';
  return null; // pending / unknown / anything new stays STILL_UNKNOWN
}

export interface UxUnknownOutcome {
  /** The original reference; null when the server gave none and the client had none. */
  reference: string | null;
}

/**
 * Whether a failed provider request has an UNKNOWN outcome. A registered
 * rejection with field errors or a plain refusal is a known "not applied".
 */
export function unknownOutcomeFromError(error: unknown, fallbackReference: string | null = null): UxUnknownOutcome | null {
  if (error === null || error === undefined) return null;
  const env = toUxErrorEnvelope(error);
  if (env && (env.code === UX_RECONCILE_REQUIRED || env.next_action === 'CHECK_STATUS')) {
    return { reference: env.reference ?? fallbackReference };
  }
  if (!env && isAmbiguousTransportFailure(error)) return { reference: fallbackReference };
  return null;
}

/**
 * Reconcile an admin-visible payment by its reference through the NestJS
 * finance read (`GET /finance/payments/:id`). A 404 is NOT proof the charge
 * did not happen (the provider callback may not have landed yet), so it maps
 * to STILL_UNKNOWN, never NOT_APPLIED.
 */
export async function checkFinancePaymentStatus(reference: string): Promise<UxReconcileResult> {
  try {
    const response = await backendApi.get(`/finance/payments/${encodeURIComponent(reference)}`);
    return mapPaymentStatusToReconcile(response.data) ?? 'STILL_UNKNOWN';
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return 'STILL_UNKNOWN';
    throw error;
  }
}
