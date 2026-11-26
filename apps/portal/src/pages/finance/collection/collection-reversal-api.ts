/**
 * FR-028 (BP-PAYMENT-REVERSAL-001) manual reversal calls through the portal's
 * backendApi client only, online-only (FR-006). The paths are the release
 * catalogue bindings `finance.reversal.record` (POST /finance/reversals) and
 * `finance.reversal.decide` (POST /finance/reversals/:id/decision); the list
 * is GET /finance/reversals. Shapes are the backend DTOs:
 * FinanceLedgerReversalRequestDto, FinanceLedgerAdjustmentDecisionDto,
 * FinanceLedgerAdjustmentResponseDto and FinanceLedgerAdjustmentPageDto.
 *
 * Every mutation sends its `intent_id` in the body and as the
 * `Idempotency-Key` header, so a retry after a lost response is the same
 * request. Separation of duties (the requester never decides) is enforced by
 * the server; the screen only presents its answer.
 *
 * NOTE (FR-008): hand-written until packages/shared is regenerated from
 * backend/openapi.json at batch time.
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { collectionMutation, collectionRead } from './collection-online-only';
import type { AdjustmentPage } from './collection-types';

export const REVERSAL_PAGE_LIMIT = 25;

/** Query key of the requested-reversal queue, invalidated after a request. */
export const REVERSAL_QUEUE_KEY = ['finance-collection', 'reversals', 'requested'] as const;

export const REVERSAL_PATHS = {
  reversals: '/finance/reversals',
  decision: (id: string) => `/finance/reversals/${encodeURIComponent(id)}/decision`,
} as const;

/** The server's exact-money shape (FINANCE_EXACT_MONEY_PATTERN). */
const LEDGER_MONEY = /^(0|[1-9]\d{0,12})\.\d{2}$/;

export const isLedgerMoney = (value: string): boolean => LEDGER_MONEY.test(value.trim());

/** One allocation to unwind on approval (FinanceLedgerUnwindLineDto). */
export interface ReversalUnwindLine {
  obligation_id: string;
  amount: string;
}

/** POST /finance/reversals body without the intent id. */
export interface ReversalRequestInput {
  settlement_id: string;
  amount: string;
  currency: string;
  reason: string;
  unwind?: ReversalUnwindLine[];
}

export type ReversalStatus = 'requested' | 'applied' | 'rejected';

/** FinanceLedgerAdjustmentResponseDto for a reversal. */
export interface ReversalRecord {
  id: string;
  kind: 'reversal';
  origin: string;
  obligation_id: string | null;
  settlement_id: string | null;
  amount: string;
  currency: string;
  status: ReversalStatus;
  correction_of: string | null;
  version: number;
  is_payment: false;
}

export type ReversalDecision = 'apply' | 'reject';

const idempotent = (intentId: string) => ({
  headers: { 'Idempotency-Key': intentId },
});

/** Records one requested reversal; success is reported only from this response. */
export async function requestReversal(
  intentId: string,
  input: ReversalRequestInput,
): Promise<ReversalRecord> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<ReversalRecord>(
      REVERSAL_PATHS.reversals,
      { ...input, intent_id: id },
      idempotent(id),
    ),
  );
  return data;
}

/** Applies or rejects one requested reversal as a distinct approver. */
export async function decideReversal(
  intentId: string,
  reversalId: string,
  decision: ReversalDecision,
): Promise<ReversalRecord> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<ReversalRecord>(
      REVERSAL_PATHS.decision(reversalId),
      { intent_id: id, decision },
      idempotent(id),
    ),
  );
  return data;
}

/** Keyset page of reversal facts in the caller's scope. */
export async function listReversals(
  status: ReversalStatus,
  cursor: string | null,
): Promise<AdjustmentPage<ReversalRecord>> {
  const { data } = await collectionRead(() =>
    backendApi.get<AdjustmentPage<ReversalRecord>>(REVERSAL_PATHS.reversals, {
      params: { status, limit: REVERSAL_PAGE_LIMIT, ...(cursor ? { cursor } : {}) },
    }),
  );
  return data;
}
