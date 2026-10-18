import { Prisma } from '@prisma/client';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';
import {
  reverseInvoiceCreditForRefund,
  reverseLockedInvoiceCreditForRefund,
} from './refund-invoice-reversal.helper';
import { reverseOverpaymentRefund } from './refund-overpayment-reversal.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';

type Tx = Prisma.TransactionClient;
type PaymentAllocationState = {
  id?: string;
  amount?: unknown;
  invoice_id?: string | null;
  payment_method?: string | null;
  metadata?: unknown;
};
type CentAllocation = { invoice_id: string; cents: bigint };
type TableAllocation = CentAllocation & {
  id: string;
  tenant_id: string;
  amount_text: string;
};
const STATE_KEY = 'manual_refund_allocations';
const TOTAL_KEY = 'manual_refunded_amount';
const VERSION_KEY = 'manual_refund_version';
const REPRESENTATION_KEY = 'manual_refund_representation';
const MAX_PAYMENT_MINOR_UNITS = 999_999_999_999_999n;
const hasOwn = (record: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(record, key);
const metadataCents = (value: unknown): bigint | null => {
  const amount = minorUnitsFromMoney(value);
  return amount !== null && amount >= 0n ? amount : null;
};
function metadataRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
function allocationCaps(metadata: unknown): CentAllocation[] | null {
  const record = metadataRecord(metadata);
  if (!hasOwn(record, 'invoice_allocations')) return [];
  const raw = record.invoice_allocations;
  if (!Array.isArray(raw)) return null;
  const byInvoice = new Map<string, bigint>();
  for (const allocation of raw) {
    if (!allocation || typeof allocation !== 'object') return null;
    const row = allocation as Record<string, unknown>;
    const invoiceId = row.invoice_id;
    const cents = metadataCents(row.amount);
    if (
      typeof invoiceId !== 'string' ||
      !invoiceId ||
      cents === null ||
      cents <= 0n ||
      cents > MAX_PAYMENT_MINOR_UNITS ||
      byInvoice.has(invoiceId)
    ) {
      return null;
    }
    byInvoice.set(invoiceId, cents);
  }
  const total = [...byInvoice.values()].reduce((sum, cents) => sum + cents, 0n);
  if (total > MAX_PAYMENT_MINOR_UNITS) return null;
  return [...byInvoice].map(([invoice_id, cents]) => ({ invoice_id, cents }));
}
function allocateCents(
  capacities: CentAllocation[],
  requested: bigint,
): CentAllocation[] | null {
  const total = capacities.reduce((sum, item) => sum + item.cents, 0n);
  if (requested < 0n || requested > total) return null;
  if (requested === 0n) {
    return capacities.map(({ invoice_id }) => ({ invoice_id, cents: 0n }));
  }
  const denominator = total;
  const quotas = capacities.map((item, index) => {
    const numerator = requested * item.cents;
    return {
      ...item,
      index,
      assigned: numerator / denominator,
      remainder: numerator % denominator,
    };
  });
  let left = requested - quotas.reduce((sum, item) => sum + item.assigned, 0n);
  const remainderOrder = [...quotas].sort((a, b) => {
    if (a.remainder === b.remainder) return a.index - b.index;
    return a.remainder > b.remainder ? -1 : 1;
  });
  for (const item of remainderOrder) {
    if (left === 0n) break;
    if (item.assigned < item.cents) {
      item.assigned += 1n;
      left -= 1n;
    }
  }
  if (left !== 0n) return null;
  return quotas.map(({ invoice_id, assigned }) => ({
    invoice_id,
    cents: assigned,
  }));
}
function usedAllocationCents(
  caps: CentAllocation[],
  metadata: Record<string, unknown>,
): CentAllocation[] | null {
  const stored = metadata[STATE_KEY];
  if (stored === undefined) {
    if (!hasOwn(metadata, TOTAL_KEY)) return allocateCents(caps, 0n);
    const legacyTotal = metadataCents(metadata[TOTAL_KEY]);
    if (legacyTotal === null) return null;
    if (legacyTotal === 0n) return allocateCents(caps, 0n);
    // Old per-refund rounding is not reconstructable; guessing risks over-debit.
    return null;
  }
  if (!Array.isArray(stored)) return null;
  const used = new Map(caps.map((item) => [item.invoice_id, 0n]));
  for (const raw of stored) {
    if (!raw || typeof raw !== 'object') return null;
    const row = raw as Record<string, unknown>;
    const invoiceId = row.invoice_id;
    const cents = metadataCents(row.amount);
    if (
      typeof invoiceId !== 'string' ||
      !used.has(invoiceId) ||
      cents === null
    ) {
      return null;
    }
    used.set(invoiceId, (used.get(invoiceId) ?? 0n) + cents);
  }
  const state = caps.map((cap) => ({
    invoice_id: cap.invoice_id,
    cents: used.get(cap.invoice_id) ?? 0n,
  }));
  // Stored exact state requires an explicit cumulative total; explicit zero is valid.
  const cumulative = metadataCents(metadata[TOTAL_KEY]);
  const storedTotal = state.reduce((sum, item) => sum + item.cents, 0n);
  return state.some(
    (item, index) => item.cents < 0n || item.cents > caps[index].cents,
  ) ||
    cumulative === null ||
    storedTotal !== cumulative
    ? null
    : state;
}

function storedManualShares(
  metadata: Record<string, unknown>,
): CentAllocation[] | null {
  const stored = metadata[STATE_KEY];
  const cumulative = hasOwn(metadata, TOTAL_KEY)
    ? metadataCents(metadata[TOTAL_KEY])
    : 0n;
  if (cumulative === null) return null;
  if (stored === undefined) return cumulative === 0n ? [] : null;
  if (!Array.isArray(stored)) return null;
  const byInvoice = new Map<string, bigint>();
  for (const raw of stored) {
    if (!raw || typeof raw !== 'object') return null;
    const row = raw as Record<string, unknown>;
    const invoiceId = row.invoice_id;
    const cents = metadataCents(row.amount);
    if (
      typeof invoiceId !== 'string' ||
      !invoiceId ||
      cents === null ||
      cents <= 0n ||
      byInvoice.has(invoiceId)
    ) {
      return null;
    }
    byInvoice.set(invoiceId, cents);
  }
  const total = [...byInvoice.values()].reduce((sum, cents) => sum + cents, 0n);
  return total === cumulative
    ? [...byInvoice].map(([invoice_id, cents]) => ({ invoice_id, cents }))
    : null;
}

/** Strict cumulative manual reversal used by every provider/manual lifecycle. */
export function exactManualRefundCents(
  value: unknown,
  captured: bigint,
): bigint | null {
  const metadata = metadataRecord(value);
  const keysPresent =
    hasOwn(metadata, STATE_KEY) ||
    hasOwn(metadata, TOTAL_KEY) ||
    hasOwn(metadata, VERSION_KEY) ||
    hasOwn(metadata, REPRESENTATION_KEY);
  if (!keysPresent) return 0n;
  if (
    metadata[VERSION_KEY] !== 'v1' ||
    !['direct_v1', 'metadata_v1', 'table_v1'].includes(
      String(metadata[REPRESENTATION_KEY]),
    )
  ) {
    return null;
  }
  const shares = storedManualShares(metadata);
  if (!shares) return null;
  const total = shares.reduce((sum, share) => sum + share.cents, 0n);
  return total <= captured ? total : null;
}

function providerReversalCents(
  payment: PaymentAllocationState,
  metadata: Record<string, unknown>,
  captured: bigint,
): bigint | null {
  if (payment.payment_method !== 'stripe') {
    for (const key of ['refunded_amount', 'stripe_disputed_amount'] as const) {
      if (!hasOwn(metadata, key)) continue;
      const value = metadataCents(metadata[key]);
      if (value === null || value !== 0n) return null;
    }
    return 0n;
  }
  const hasProviderState =
    hasOwn(metadata, 'refunded_amount') ||
    hasOwn(metadata, 'stripe_disputed_amount');
  if (metadata.stripe_financial_version !== 'v1') {
    return hasProviderState ? null : 0n;
  }
  const refunded = metadataCents(metadata.refunded_amount);
  const disputed = metadataCents(metadata.stripe_disputed_amount);
  if (
    refunded === null ||
    disputed === null ||
    refunded > captured ||
    disputed > captured
  ) {
    return null;
  }
  const combined = refunded + disputed;
  return combined < captured ? combined : captured;
}

async function reverseShares(
  tx: Tx,
  tenantId: string,
  payment: PaymentAllocationState,
  shares: CentAllocation[],
): Promise<boolean> {
  const nonzero = shares
    .filter((share) => share.cents > 0n)
    .sort((a, b) => a.invoice_id.localeCompare(b.invoice_id));
  if (payment.id) {
    for (const invoice of nonzero) {
      await lockAndAssertInvoiceRelations(tx, {
        tenantId,
        invoiceId: invoice.invoice_id,
        context: 'Manual refund allocation reversal',
      });
    }
  }
  for (const share of nonzero) {
    const amount = fixedMoneyFromMinorUnits(share.cents);
    const reversed = payment.id
      ? await reverseLockedInvoiceCreditForRefund(
          tx,
          tenantId,
          share.invoice_id,
          amount,
        )
      : await reverseInvoiceCreditForRefund(
          tx,
          tenantId,
          share.invoice_id,
          amount,
        );
    if (!reversed) return false;
  }
  return true;
}

function stageManualState(
  payment: PaymentAllocationState,
  metadata: Record<string, unknown>,
  representation: 'direct_v1' | 'metadata_v1' | 'table_v1',
  shares: CentAllocation[],
): void {
  const rows = shares
    .filter((share) => share.cents > 0n)
    .sort((a, b) => a.invoice_id.localeCompare(b.invoice_id));
  const total = rows.reduce((sum, share) => sum + share.cents, 0n);
  payment.metadata = {
    ...metadata,
    [VERSION_KEY]: 'v1',
    [REPRESENTATION_KEY]: representation,
    [TOTAL_KEY]: fixedMoneyFromMinorUnits(total),
    [STATE_KEY]: rows.map((share) => ({
      invoice_id: share.invoice_id,
      amount: fixedMoneyFromMinorUnits(share.cents),
    })),
  };
}

async function reverseTableAllocations(
  tx: Tx,
  tenantId: string,
  payment: PaymentAllocationState,
  metadata: Record<string, unknown>,
  amountCents: bigint,
): Promise<boolean | null> {
  if (!payment.id) return null;
  const rawRows = await tx.$queryRaw<
    Array<{
      id: string;
      tenant_id: string;
      invoice_id: string;
      amount_text: string;
    }>
  >(Prisma.sql`
    SELECT allocation.id, allocation.tenant_id, allocation.invoice_id,
      allocation.amount::numeric(15, 2)::text AS amount_text
    FROM public.payment_allocations AS allocation
    WHERE allocation.payment_id = ${payment.id}::uuid
    ORDER BY allocation.invoice_id, allocation.id
    FOR UPDATE OF allocation
  `);
  if (rawRows.length === 0) return null;
  if (hasOwn(metadata, 'invoice_allocations')) return false;

  const seenInvoices = new Set<string>();
  const rows: TableAllocation[] = [];
  for (const row of rawRows) {
    const cents = minorUnitsFromMoney(row.amount_text);
    if (
      row.tenant_id !== tenantId ||
      cents === null ||
      cents <= 0n ||
      seenInvoices.has(row.invoice_id)
    ) {
      return false;
    }
    seenInvoices.add(row.invoice_id);
    rows.push({ ...row, cents });
  }

  const captured = minorUnitsFromMoney(payment.amount);
  const prior = storedManualShares(metadata);
  if (captured === null || captured <= 0n || !prior) return false;
  const providerReversed = providerReversalCents(payment, metadata, captured);
  if (providerReversed === null) return false;
  const priorTotal = prior.reduce((sum, share) => sum + share.cents, 0n);
  const reversedBefore = priorTotal + providerReversed;
  const expectedCurrent =
    captured > reversedBefore ? captured - reversedBefore : 0n;
  const current = rows.reduce((sum, row) => sum + row.cents, 0n);
  if (current !== expectedCurrent) return false;

  const shares = allocateCents(rows, amountCents);
  if (!shares || !(await reverseShares(tx, tenantId, payment, shares))) {
    return false;
  }

  for (const row of rows) {
    const share = shares.find(
      (candidate) => candidate.invoice_id === row.invoice_id,
    );
    const next = row.cents - (share?.cents ?? 0n);
    const written =
      next === 0n
        ? await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
            DELETE FROM public.payment_allocations AS allocation
            WHERE allocation.id = ${row.id}::uuid
              AND allocation.payment_id = ${payment.id}::uuid
              AND allocation.tenant_id = ${tenantId}::uuid
              AND allocation.invoice_id = ${row.invoice_id}::uuid
              AND allocation.amount = ${row.amount_text}::numeric
            RETURNING allocation.id
          `)
        : await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
            UPDATE public.payment_allocations AS allocation
            SET amount = ${fixedMoneyFromMinorUnits(next)}::numeric
            WHERE allocation.id = ${row.id}::uuid
              AND allocation.payment_id = ${payment.id}::uuid
              AND allocation.tenant_id = ${tenantId}::uuid
              AND allocation.invoice_id = ${row.invoice_id}::uuid
              AND allocation.amount = ${row.amount_text}::numeric
            RETURNING allocation.id
          `);
    if (written.length !== 1) return false;
  }

  const cumulative = new Map(
    prior.map((share) => [share.invoice_id, share.cents]),
  );
  for (const share of shares) {
    cumulative.set(
      share.invoice_id,
      (cumulative.get(share.invoice_id) ?? 0n) + share.cents,
    );
  }
  stageManualState(
    payment,
    metadata,
    'table_v1',
    [...cumulative].map(([invoice_id, cents]) => ({ invoice_id, cents })),
  );
  return true;
}

export async function reverseRefundAcrossAllocations(
  tx: Tx,
  tenantId: string,
  payment: PaymentAllocationState | null | undefined,
  refundAmount: Prisma.Decimal.Value,
  sourceRefundId?: string,
): Promise<boolean> {
  const amountCents = minorUnitsFromMoney(refundAmount);
  if (amountCents === null) return false;
  if (amountCents <= 0n) return true;
  const overpaymentReversed = await reverseOverpaymentRefund(
    tx,
    tenantId,
    payment,
    refundAmount,
    sourceRefundId,
  );
  if (overpaymentReversed !== null) return overpaymentReversed;
  const metadata = metadataRecord(payment?.metadata);
  if (payment) {
    const tableReversed = await reverseTableAllocations(
      tx,
      tenantId,
      payment,
      metadata,
      amountCents,
    );
    if (tableReversed !== null) return tableReversed;
  }
  const caps = allocationCaps(metadata);
  if (!caps) return false;
  if (caps.length === 0) {
    const hasManualState =
      hasOwn(metadata, STATE_KEY) ||
      hasOwn(metadata, TOTAL_KEY) ||
      hasOwn(metadata, VERSION_KEY) ||
      hasOwn(metadata, REPRESENTATION_KEY);
    if (
      hasManualState &&
      (metadata[VERSION_KEY] !== 'v1' ||
        metadata[REPRESENTATION_KEY] !== 'direct_v1')
    ) {
      return false;
    }
    if (!payment?.invoice_id) return true;
    const captured = minorUnitsFromMoney(payment.amount);
    const prior = storedManualShares(metadata);
    if (!prior) return false;
    if (captured === null && !payment.id) {
      const shares = [{ invoice_id: payment.invoice_id, cents: amountCents }];
      if (!(await reverseShares(tx, tenantId, payment, shares))) return false;
      stageManualState(payment, metadata, 'direct_v1', shares);
      return true;
    }
    if (captured === null || captured <= 0n) return false;
    const providerReversed = providerReversalCents(payment, metadata, captured);
    if (providerReversed === null) return false;
    const priorTotal = prior.reduce((sum, share) => sum + share.cents, 0n);
    const remaining =
      captured > priorTotal + providerReversed
        ? captured - priorTotal - providerReversed
        : 0n;
    if (amountCents > remaining) return false;
    const shares = [{ invoice_id: payment.invoice_id, cents: amountCents }];
    if (!(await reverseShares(tx, tenantId, payment, shares))) return false;
    const cumulative = new Map(
      prior.map((share) => [share.invoice_id, share.cents]),
    );
    cumulative.set(
      payment.invoice_id,
      (cumulative.get(payment.invoice_id) ?? 0n) + amountCents,
    );
    stageManualState(
      payment,
      metadata,
      'direct_v1',
      [...cumulative].map(([invoice_id, cents]) => ({ invoice_id, cents })),
    );
    return true;
  }
  const captured = minorUnitsFromMoney(payment?.amount);
  const providerReversed = payment
    ? providerReversalCents(payment, metadata, captured ?? 0n)
    : 0n;
  if (providerReversed === null || providerReversed > 0n) return false;
  const used = usedAllocationCents(caps, metadata);
  if (!used) return false;
  const remaining = caps.map((cap, index) => ({
    invoice_id: cap.invoice_id,
    cents: cap.cents - used[index].cents,
  }));
  const shares = allocateCents(remaining, amountCents);
  if (!shares) return false;
  if (!payment || !(await reverseShares(tx, tenantId, payment, shares))) {
    return false;
  }
  if (payment) {
    stageManualState(
      payment,
      metadata,
      'metadata_v1',
      caps.map((cap, index) => ({
        invoice_id: cap.invoice_id,
        cents:
          used[index].cents +
          (shares.find((share) => share.invoice_id === cap.invoice_id)?.cents ??
            0n),
      })),
    );
  }
  return true;
}
