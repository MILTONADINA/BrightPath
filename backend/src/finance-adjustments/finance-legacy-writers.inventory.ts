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
 * The ten legacy fee writers below were the remainder of
 * OQ-S18-LEGACY-001: three now DELEGATE to the feature-18 ledger contract
 * (`PATCH /finance/payments/:id` prepares an appended correction, both legacy
 * explicit reconciliation writers append a ledger allocation), and seven answer
 * the standard disabled response. With no row LIVE,
 * `legacyFinanceWritersDisposed()` is true, so `isFinanceAdjustmentsOperationAdmitted`
 * no longer refuses every ledger operation for FR-028's reason; the signed
 * release profile and the PENDING global-acceptance cells still decide
 * admission.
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
    // FR-028 R4: the online-intent placeholder still inserts into `payments`
    // (pending-payment-create.helper.ts), and no ledger operation records a
    // pending provider placeholder. Fail closed until Feature 19 owns it.
    disabled(
      'POST',
      '/finance/payments/pending',
      'finance-payments-extra.controller.ts',
    ),
    // FR-028 R2/R4: a status-only edit prepares one appended ledger correction
    // and every money/identity edit answers the disabled response
    // (payment-edit-disposition.helper.ts); no `payments` write remains.
    delegated(
      'PATCH',
      '/finance/payments/:id',
      'finance-payments-extra.controller.ts',
    ),
    // FR-028 R4: reconciliation stages `payments` and increments the invoice's
    // paid total and stored balance (payment-reconcile-write.helper.ts); the
    // provider-settlement replacement belongs to Feature 19.
    disabled(
      'POST',
      '/finance/payments/:id/reconcile',
      'finance-payments.controller.ts',
    ),
    // FR-028 R3: both explicit writers append a ledger allocation through
    // `finance.settlement.allocate` (legacy-reconciliation-allocation.helper.ts).
    delegated(
      'POST',
      '/finance/reconciliation',
      'finance-reconciliation.controller.ts',
    ),
    // FR-028 R6: no approved auto-match allocation policy exists; the handler
    // answers the registered disabled response itself.
    disabled(
      'POST',
      '/finance/reconciliation/auto-match',
      'finance-reconciliation.controller.ts',
    ),
    delegated(
      'POST',
      '/finance/reconciliation/match',
      'finance-reconciliation.controller.ts',
    ),
    // FR-028 R4: redemption still decrements `credit_notes.remaining_balance`
    // in place (credit-note-redemption.helper.ts). Credits stay disabled and
    // go through BP-FIN-CORRECTION-001, so this fails closed (see
    // fr028-r4.md).
    disabled(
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
    // FR-028 R4: the legacy plan writers store `payment_plans` /
    // `payment_installments` outside the feature-18 plan-agreement contract
    // (finance-plan-agreements.service.ts), which no approved profile admits;
    // fail closed (see fr028-r4.md).
    disabled(
      'POST',
      '/finance/payment-plans',
      'finance-student-finance.controller.ts',
    ),
    // FR-028 R4: "mark paid" inserts a completed `payments` row and credits the
    // invoice (payment-installment-settlement.helper.ts); no ledger operation
    // records an installment settlement.
    disabled(
      'PATCH',
      '/finance/payment-plans/:planId/installments/:installmentId',
      'finance-dashboard.controller.ts',
    ),
    // `/payments/*` portal gateway aliases: a second path to `payments` and
    // `refunds` (FR-028 "no second path"), held to the same disposition.
    // FR-028 R4: the alias still inserts a pending `payments` row
    // (finance-bank.service.ts); fail closed with provider initiation.
    disabled(
      'POST',
      '/payments/bank/initiate',
      'payments-gateway.controller.ts',
    ),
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
