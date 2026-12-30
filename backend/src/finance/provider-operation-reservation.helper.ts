import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { computeObligationHeadroom } from '../finance-collection/ledger/ledger-headroom.helper';
import { minorUnitsFromMoney } from './exact-decimal.helper';
import { isProviderPayableInvoiceStatus } from './provider-invoice-payability';
import type {
  IntentRow,
  EffectRow,
  ProviderOperationDb,
} from './provider-operation-store.helper';

/**
 * Feature 75 FR-014 (BP-BLUEPRINT-0450-MANDATE-001, INV-AUTHZ-008): a
 * money-bearing provider effect reserves an AUTHORITATIVE entitlement before
 * dispatch. Every function here runs inside the dispatch transaction, before
 * any adapter call, under the tenant finance advisory lock that Stripe,
 * M-Pesa, manual settlement and subscription collection already share
 * (`subscription-collection-reservation.helper.ts`), so two concurrent
 * intents cannot reserve the same headroom on two Vercel instances.
 *
 * - PROMPT: always collects an invoice; the invoice must be payable, in the
 *   intent's exact currency, with enough unreserved outstanding headroom.
 * - MANDATE: when `obligation_ref` names an invoice of the same tenant and
 *   school, the same invoice reservation applies; the school's entitlement is
 *   checked separately by `provider-mandate-lapse.helper.ts`.
 * - PAYOUT: reserves through the DI-injected `PayoutEntitlementReserver`,
 *   whose production default denies (see below).
 * - TOKENIZE moves no money and reserves nothing.
 *
 * Money stays in exact integer minor units (bigint) and is never summed or
 * converted across currencies (INV-MONEY-002, INV-MONEY-004, FR-013).
 */

export const PAYOUT_ENTITLEMENT_RESERVER = Symbol(
  'PAYOUT_ENTITLEMENT_RESERVER',
);

/** Typed reasons an entitlement reservation denies before effect. */
export type EntitlementDenialReason =
  | 'obligation_not_invoice'
  | 'obligation_not_found'
  | 'obligation_not_payable'
  | 'obligation_currency_mismatch'
  | 'obligation_amount_unreadable'
  | 'obligation_headroom_insufficient'
  | 'reservation_capacity_exceeded'
  | 'payout_entitlement_unresolved'
  | 'payout_entitlement_denied'
  | 'mandate_entitlement_unresolved'
  | 'mandate_entitlement_lapsed';

export type PayoutEntitlementVerdict =
  | { readonly outcome: 'reserved'; readonly entitlementRef: string }
  | { readonly outcome: 'deny'; readonly reason: EntitlementDenialReason };

/**
 * The entitlement a payout reserves against. OPEN QUESTION (FR-014 /
 * BP-BLUEPRINT-0450-PAYOUT-001): neither the feature-75 spec nor BLUEPRINT.md
 * (sections 3.6, 9.6, 16.3) defines which balance or entitlement a payout
 * reserves against (school float, settlement account, aid award, refund
 * headroom...). No balance source is guessed here: a binding must be
 * supplied by an approved decision; until then the production default below
 * denies every payout before effect.
 */
export interface PayoutEntitlementReserver {
  reserve(
    tx: ProviderOperationDb,
    intent: Readonly<IntentRow>,
  ): Promise<PayoutEntitlementVerdict>;
}

/** Production default: no payout entitlement source is approved (deny). */
export class UnresolvedPayoutEntitlementReserver implements PayoutEntitlementReserver {
  reserve(): Promise<PayoutEntitlementVerdict> {
    return Promise.resolve({
      outcome: 'deny',
      reason: 'payout_entitlement_unresolved',
    });
  }
}

export type ReservationVerdict =
  | { readonly outcome: 'not_required' }
  | { readonly outcome: 'reserved'; readonly reservationId: string }
  | { readonly outcome: 'deny'; readonly reason: EntitlementDenialReason };

/** Bounded read of competing holds; reaching the cap fails closed. */
const HELD_READ_LIMIT = 100;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Tenant finance serialization boundary shared with every finance writer. */
export async function lockTenantFinance(
  tx: ProviderOperationDb,
  tenantId: string,
): Promise<void> {
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${`brightpath:finance:${tenantId}`}, 0))`,
  );
}

/**
 * Reserve the entitlement for one REQUESTED intent. Re-entrant: an intent
 * that already holds a reservation (a replayed dispatch that lost the claim
 * race) reuses it instead of reserving the headroom twice.
 */
export async function reserveEntitlementBeforeDispatch(
  tx: ProviderOperationDb,
  payout: PayoutEntitlementReserver,
  intent: IntentRow,
  effect: EffectRow,
): Promise<ReservationVerdict> {
  if (intent.operation === 'TOKENIZE') return { outcome: 'not_required' };
  if (intent.amount_minor === null || intent.currency === null) {
    return { outcome: 'deny', reason: 'obligation_amount_unreadable' };
  }
  await lockTenantFinance(tx, intent.tenant_id);
  const existing = await tx.provider_operation_reservations.findFirst({
    where: {
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      intent_ref: intent.id,
      state: 'HELD',
    },
    select: { id: true },
  });
  if (existing) return { outcome: 'reserved', reservationId: existing.id };

  if (intent.operation === 'PAYOUT') {
    const verdict = await payout.reserve(tx, intent);
    if (verdict.outcome === 'deny') return verdict;
    return hold(
      tx,
      intent,
      effect,
      'PAYOUT_ENTITLEMENT',
      verdict.entitlementRef,
    );
  }
  const invoiceId = invoiceRefOf(intent.obligation_ref);
  if (invoiceId === null) {
    // A PROMPT always collects an invoice; a mandate for a plan or with no
    // obligation is governed by the school entitlement check alone.
    return intent.operation === 'PROMPT'
      ? { outcome: 'deny', reason: 'obligation_not_invoice' }
      : { outcome: 'not_required' };
  }
  const invoice = await tx.invoices.findFirst({
    where: {
      id: invoiceId,
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      deleted_at: null,
    },
    select: {
      total_amount: true,
      amount_paid: true,
      currency: true,
      status: true,
    },
  });
  if (!invoice) {
    return intent.operation === 'PROMPT'
      ? { outcome: 'deny', reason: 'obligation_not_found' }
      : { outcome: 'not_required' };
  }
  const denial = await invoiceHeadroomDenial(tx, intent, invoiceId, invoice);
  if (denial) return { outcome: 'deny', reason: denial };
  return hold(tx, intent, effect, 'INVOICE', invoiceId);
}

async function invoiceHeadroomDenial(
  tx: ProviderOperationDb,
  intent: IntentRow,
  invoiceId: string,
  invoice: {
    total_amount: Prisma.Decimal;
    amount_paid: Prisma.Decimal | null;
    currency: string | null;
    status: string | null;
  },
): Promise<EntitlementDenialReason | null> {
  if (!isProviderPayableInvoiceStatus(invoice.status))
    return 'obligation_not_payable';
  // Never assume a currency and never convert: exact ISO match only.
  const invoiceCurrency = invoice.currency
    ? invoice.currency.trim().toUpperCase()
    : null;
  if (invoiceCurrency === null || invoiceCurrency !== intent.currency) {
    return 'obligation_currency_mismatch';
  }
  // B65-C3: the one shared obligation headroom (paid, ledger allocations,
  // credits, waivers AND committed aid), computed under the tenant finance lock
  // taken by reserveEntitlementBeforeDispatch.
  const shared = await computeObligationHeadroom(tx, {
    tenantId: intent.tenant_id,
    organizationId: intent.organization_id,
    obligationId: invoiceId,
    total: invoice.total_amount,
    amountPaid: invoice.amount_paid,
  });
  const floored = shared.headroom.lt(0)
    ? new Prisma.Decimal(0)
    : shared.headroom;
  const outstanding = minorUnitsFromMoney(floored);
  if (outstanding === null) return 'obligation_amount_unreadable';

  const held = await tx.provider_operation_reservations.findMany({
    where: {
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      obligation_kind: 'INVOICE',
      obligation_ref: invoiceId,
      currency: invoiceCurrency,
      state: 'HELD',
    },
    select: { amount_minor: true },
    take: HELD_READ_LIMIT,
  });
  if (held.length >= HELD_READ_LIMIT) return 'reservation_capacity_exceeded';
  let reserved = 0n;
  for (const row of held) reserved += BigInt(row.amount_minor);
  const headroom = outstanding - reserved;
  const amount = intent.amount_minor ?? 0n;
  if (amount <= 0n || amount > headroom)
    return 'obligation_headroom_insufficient';
  return null;
}

async function hold(
  tx: ProviderOperationDb,
  intent: IntentRow,
  effect: EffectRow,
  kind: 'INVOICE' | 'PAYOUT_ENTITLEMENT',
  obligationRef: string,
): Promise<ReservationVerdict> {
  const row = await tx.provider_operation_reservations.create({
    data: {
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      intent_ref: intent.id,
      effect_ref: effect.id,
      operation: intent.operation,
      obligation_kind: kind,
      obligation_ref: obligationRef,
      amount_minor: intent.amount_minor as bigint,
      currency: intent.currency as string,
      state: 'HELD',
    },
    select: { id: true },
  });
  return { outcome: 'reserved', reservationId: row.id };
}

/**
 * Release the hold when the effect provably did not happen (FAILED) or a
 * standing mandate is REVOKED. SUCCEEDED and INDETERMINATE keep the hold:
 * the settlement writer that credits `invoices.amount_paid` must move it to
 * SETTLED in that same transaction (see wiring notes), so headroom is never
 * counted twice nor freed before money is accounted for.
 */
export async function releaseReservation(
  tx: ProviderOperationDb,
  intent: Pick<IntentRow, 'tenant_id' | 'organization_id' | 'id'>,
): Promise<void> {
  await tx.provider_operation_reservations.updateMany({
    where: {
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      intent_ref: intent.id,
      state: 'HELD',
    },
    data: {
      state: 'RELEASED',
      released_at: new Date(),
      updated_at: new Date(),
    },
  });
}

function invoiceRefOf(ref: string | null): string | null {
  if (ref === null) return null;
  const trimmed = ref.trim();
  return UUID.test(trimmed) ? trimmed.toLowerCase() : null;
}

// ------------------------------------------------ school mandate entitlement
// Declared here (not in provider-mandate-lapse.helper.ts) so the dispatch
// helper can use it without importing the revoker (no import cycle).

/**
 * OPEN QUESTION: the spec and BLUEPRINT.md section 3.6 say entitlement is
 * live server-authoritative state but name no source for a SCHOOL's mandate
 * entitlement (SaaS subscription, fee-collection capability, the obligation
 * itself?) and BLUEPRINT 3.6 states no entitlement implementation exists. The
 * production binding therefore answers `unresolved` (deny, fail closed) until
 * an approved source is bound to `MANDATE_ENTITLEMENT_CHECKER`.
 */
export const MANDATE_ENTITLEMENT_CHECKER = Symbol(
  'MANDATE_ENTITLEMENT_CHECKER',
);

export type MandateEntitlementStatus =
  | { readonly status: 'current' }
  | { readonly status: 'unresolved' }
  | { readonly status: 'lapsed'; readonly lapsedAt: Date | null };

export interface MandateEntitlementChecker {
  check(
    db: ProviderOperationDb,
    mandate: Readonly<IntentRow>,
    now: Date,
  ): Promise<MandateEntitlementStatus>;
}

/** Production default: no approved school-entitlement source (deny). */
export class UnresolvedMandateEntitlementChecker implements MandateEntitlementChecker {
  check(): Promise<MandateEntitlementStatus> {
    return Promise.resolve({ status: 'unresolved' });
  }
}

/** Map a non-current status to its typed denial reason (null when current). */
export function mandateEntitlementDenial(
  status: MandateEntitlementStatus,
): EntitlementDenialReason | null {
  if (status.status === 'current') return null;
  return status.status === 'lapsed'
    ? 'mandate_entitlement_lapsed'
    : 'mandate_entitlement_unresolved';
}

/** The typed entitlement denial maps to the existing OPERATION_NOT_ADMITTED (403). */
export function entitlementDenialException(
  reason: EntitlementDenialReason,
): DomainException {
  return new DomainException(
    ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    'This provider operation has no current reserved entitlement',
    { reason },
  );
}
