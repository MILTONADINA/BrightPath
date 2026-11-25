/**
 * FR-028 legacy school-fee money writer inventory.
 *
 * Every route below creates, edits, deletes, reconciles or redeems school-fee
 * money outside the feature-18 ledger contract. Before any list-A ledger
 * operation is admitted, each must be DELEGATED (re-pointed to the ledger
 * service, DTO, idempotency contract, capability and audit write) or DISABLED
 * (answers the standard disabled response at the server).
 *
 * The disposition is enforced, not a label: every route below carries
 * `@LegacyFinanceWriterRoute()` (legacy/legacy-finance-writer.decorator.ts),
 * whose guard answers the registered `404 RELEASE.OPERATION.DISABLED` for a
 * DISABLED entry before any domain read, and fails closed for a decorated
 * handler that has no entry here.
 *
 * Provider initiation (MTN, Airtel) is DISABLED with Feature 19 (FR-028).
 * Every other writer is still LIVE pending an owner decision on disabling the
 * legacy portal flows (OQ-S18-LEGACY-001), so `legacyFinanceWritersDisposed()`
 * is false and the ledger stays unadmitted by
 * `isFinanceAdjustmentsOperationAdmitted`.
 *
 * The route-inventory spec enumerates finance controllers and fails on any
 * money-writing handler that is absent from this list or lacks the decorator.
 */
export type LegacyWriterDisposition = 'LIVE' | 'DELEGATED' | 'DISABLED';

export interface LegacyFinanceWriter {
  readonly method: 'POST' | 'PATCH' | 'DELETE';
  readonly path: string;
  readonly controller: string;
  readonly disposition: LegacyWriterDisposition;
}

const live = (
  method: LegacyFinanceWriter['method'],
  path: string,
  controller: string,
): LegacyFinanceWriter =>
  Object.freeze({ method, path, controller, disposition: 'LIVE' as const });

const disabled = (
  method: LegacyFinanceWriter['method'],
  path: string,
  controller: string,
): LegacyFinanceWriter =>
  Object.freeze({ method, path, controller, disposition: 'DISABLED' as const });

const delegated = (
  method: LegacyFinanceWriter['method'],
  path: string,
  controller: string,
): LegacyFinanceWriter =>
  Object.freeze({
    method,
    path,
    controller,
    disposition: 'DELEGATED' as const,
  });

export const LEGACY_FINANCE_WRITERS: readonly LegacyFinanceWriter[] =
  Object.freeze([
    // FR-028 R1: both legacy record-payment routes now record a feature-18
    // manual settlement (no `payments` insert, no invoice balance write).
    delegated('POST', '/finance/payments', 'finance-payments.controller.ts'),
    delegated('POST', '/financial/payments', 'financial.controller.ts'),
    live(
      'POST',
      '/finance/payments/pending',
      'finance-payments-extra.controller.ts',
    ),
    live(
      'PATCH',
      '/finance/payments/:id',
      'finance-payments-extra.controller.ts',
    ),
    live(
      'POST',
      '/finance/payments/:id/reconcile',
      'finance-payments.controller.ts',
    ),
    live(
      'POST',
      '/finance/reconciliation',
      'finance-reconciliation.controller.ts',
    ),
    live(
      'POST',
      '/finance/reconciliation/auto-match',
      'finance-reconciliation.controller.ts',
    ),
    live(
      'POST',
      '/finance/reconciliation/match',
      'finance-reconciliation.controller.ts',
    ),
    live(
      'POST',
      '/finance/credit-notes/:creditNoteId/apply',
      'finance-reconciliation.controller.ts',
    ),
    // FR-029: the five refund transitions delegate to the ledger refund
    // operation (one appended `ledger_adjustments` fact, its capability,
    // idempotency contract and audit write). The withdraw/delete route and the
    // provider refund stay DISABLED: the ledger admits no delete and no
    // provider refund operation is admitted (CTO-DEFAULT-2026-11-25).
    delegated('POST', '/finance/refunds', 'finance-refunds.controller.ts'),
    delegated('POST', '/finance/refunds/full', 'finance-refunds.controller.ts'),
    delegated(
      'POST',
      '/finance/refunds/:id/approve',
      'finance-refunds-workflow.controller.ts',
    ),
    delegated(
      'POST',
      '/finance/refunds/:id/reject',
      'finance-refunds-workflow.controller.ts',
    ),
    delegated(
      'POST',
      '/finance/refunds/:id/process',
      'finance-refunds-workflow.controller.ts',
    ),
    disabled(
      'DELETE',
      '/finance/refunds/:id',
      'finance-refunds-workflow.controller.ts',
    ),
    live(
      'POST',
      '/finance/payment-plans',
      'finance-student-finance.controller.ts',
    ),
    live(
      'PATCH',
      '/finance/payment-plans/:planId/installments/:installmentId',
      'finance-dashboard.controller.ts',
    ),
    // `/payments/*` portal gateway aliases: a second path to `payments` and
    // `refunds` (FR-028 "no second path"), held to the same disposition.
    live('POST', '/payments/bank/initiate', 'payments-gateway.controller.ts'),
    // FR-029: no provider refund operation is admitted.
    disabled(
      'POST',
      '/payments/stripe/refund',
      'payments-gateway.controller.ts',
    ),
    // Provider initiation stays disabled with Feature 19 regardless of ledger state.
    disabled(
      'POST',
      '/finance/payments/mtn/initiate',
      'finance-gateway-payments.controller.ts',
    ),
    disabled(
      'POST',
      '/finance/payments/airtel/initiate',
      'finance-gateway-payments.controller.ts',
    ),
    disabled(
      'POST',
      '/payments/airtel/initiate',
      'payments-gateway.controller.ts',
    ),
  ]);

export function legacyFinanceWritersDisposed(
  writers: readonly LegacyFinanceWriter[] = LEGACY_FINANCE_WRITERS,
): boolean {
  return writers.every((w) => w.disposition !== 'LIVE');
}

/** Normalise a route path: one leading slash, no trailing or doubled slashes. */
export function normaliseLegacyFinancePath(path: string): string {
  const joined = `/${path}`.replace(/\/+/g, '/');
  return joined.length > 1 ? joined.replace(/\/$/, '') : joined;
}

/** Exact method + path lookup; undefined means "not inventoried" (fail closed). */
export function findLegacyFinanceWriter(
  method: string,
  path: string,
  writers: readonly LegacyFinanceWriter[] = LEGACY_FINANCE_WRITERS,
): LegacyFinanceWriter | undefined {
  const m = method.toUpperCase();
  const p = normaliseLegacyFinancePath(path);
  return writers.find((w) => w.method === m && w.path === p);
}
