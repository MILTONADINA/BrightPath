import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  ApplyStripeFinancialEffectDto,
  ReconcileStripeSubscriptionDto,
  ReserveStripeSubscriptionDto,
} from './dto/stripe-settlement.dto';
import {
  StripeFinancialEffectType,
  StripeFinancialPaymentDomain,
  StripeSubscriptionTargetStatus,
} from './dto/stripe-settlement.dto';
import { activatePaidPlanCheckoutInTransaction } from './paid-plan-checkout-activation.helper';

type Tx = Prisma.TransactionClient;

type ReservationInvoice = {
  total_amount: string;
  currency: string | null;
  status: string | null;
};

type PendingSubscriptionPayment = {
  id: string;
  payment_reference: string | null;
  payment_method: string;
  amount: string;
  currency: string | null;
};

type ReconcileCandidate = { id: string; invoice_id: string | null };
type LockedSubscriptionPayment = { currency: string | null };
type SubscriptionInvoice = {
  total_amount: string;
  currency: string | null;
  status: string | null;
  line_items: unknown;
};

type FeeContext = {
  invoice_id: string | null;
  status: string;
  amount: string;
  metadata: unknown;
};

type SubscriptionContext = {
  invoice_id: string | null;
  status: string;
  amount: string;
  currency: string | null;
};

type StoredEffectRow = { id: string; event_id: string; payload: unknown };
type EffectKind = 'refund_aggregate' | 'refund_failure' | 'dispute';
type Effect = {
  rowId?: string;
  eventKey: string;
  kind: EffectKind;
  effectId: string;
  active: bigint;
  state: string;
  providerStatus: string | null;
  failureReason: string | null;
  lastEventId: string;
  original: bigint;
};

const EFFECT_PROVIDER = 'brightpath-stripe-finance-v1';
const MONEY = /^(?:0|[1-9]\d*)\.\d{2}$/;
const TERMINAL_DISPUTE = new Set(['won', 'lost', 'warning_closed']);

function fail(message: string): never {
  throw new ConflictException(message);
}

function moneyCents(value: unknown, context: string): bigint {
  if (typeof value !== 'string' || !MONEY.test(value)) {
    return fail(`${context} was not exact two-decimal money`);
  }
  return BigInt(value.replace('.', ''));
}

function moneyText(value: bigint): string {
  if (value < 0n) return fail('financial amount became negative');
  const digits = value.toString().padStart(3, '0');
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

function legacyMoneyCents(value: unknown): bigint {
  const text =
    typeof value === 'number' && Number.isFinite(value)
      ? String(value)
      : typeof value === 'string'
        ? value
        : '';
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return 0n;
  const [whole, fraction = ''] = text.split('.');
  return BigInt(`${whole}${fraction.padEnd(2, '0')}`);
}

function oneWrite(rows: Array<{ id: string }>, message: string): void {
  if (rows.length !== 1) fail(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function currency(value: string | null): string {
  const normalized = (value ?? 'USD').toUpperCase();
  if (!/^[A-Z]{3}$/.test(normalized)) return fail('invalid ledger currency');
  return normalized;
}

function effectKey(
  dto: ApplyStripeFinancialEffectDto,
  kind: EffectKind,
  effectId: string,
): string {
  return [
    'v1',
    dto.tenant_id,
    dto.payment_domain,
    dto.payment_id,
    kind,
    effectId,
  ].join(':');
}

function parseEffect(
  row: StoredEffectRow,
  dto: ApplyStripeFinancialEffectDto,
): Effect {
  if (!isRecord(row.payload)) return fail('Stripe effect ledger is malformed');
  const p = row.payload;
  if (
    p.version !== 1 ||
    p.tenant_id !== dto.tenant_id ||
    p.payment_domain !== dto.payment_domain ||
    p.payment_id !== dto.payment_id ||
    (p.effect_type !== 'refund_aggregate' &&
      p.effect_type !== 'refund_failure' &&
      p.effect_type !== 'dispute') ||
    typeof p.effect_id !== 'string' ||
    typeof p.state !== 'string' ||
    typeof p.last_event_id !== 'string'
  ) {
    return fail('Stripe effect ledger identity is malformed');
  }
  const expectedKey = effectKey(dto, p.effect_type, p.effect_id);
  if (row.event_id !== expectedKey) {
    return fail('Stripe effect ledger identity does not match its durable key');
  }
  return {
    rowId: row.id,
    eventKey: expectedKey,
    kind: p.effect_type,
    effectId: p.effect_id,
    active: moneyCents(p.active_amount, 'Stripe effect active amount'),
    state: p.state,
    providerStatus:
      typeof p.provider_status === 'string' ? p.provider_status : null,
    failureReason:
      typeof p.failure_reason === 'string' ? p.failure_reason : null,
    lastEventId: p.last_event_id,
    original: moneyCents(p.original_amount, 'Stripe effect original amount'),
  };
}

function effectPayload(dto: ApplyStripeFinancialEffectDto, effect: Effect) {
  return JSON.stringify({
    version: 1,
    tenant_id: dto.tenant_id,
    payment_domain: dto.payment_domain,
    payment_id: dto.payment_id,
    effect_type: effect.kind,
    effect_id: effect.effectId,
    active_amount: moneyText(effect.active),
    original_amount: moneyText(effect.original),
    state: effect.state,
    provider_status: effect.providerStatus,
    failure_reason: effect.failureReason,
    last_event_id: effect.lastEventId,
  });
}

async function persistEffect(
  tx: Tx,
  dto: ApplyStripeFinancialEffectDto,
  effect: Effect,
): Promise<void> {
  const payload = effectPayload(dto, effect);
  const rows = effect.rowId
    ? await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        UPDATE public.webhook_logs AS log
        SET event_type = ${`stripe_financial:${effect.kind}`},
            payload = ${payload}::jsonb, status = 'processed',
            error_message = NULL, processed_at = CURRENT_TIMESTAMP
        WHERE log.id = ${effect.rowId}::uuid
          AND log.tenant_id = ${dto.tenant_id}::uuid
          AND log.provider = ${EFFECT_PROVIDER}
          AND log.event_id = ${effect.eventKey}
        RETURNING log.id
      `)
    : await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        INSERT INTO public.webhook_logs (
          tenant_id, provider, event_type, event_id, payload, status,
          processed_at
        ) VALUES (
          ${dto.tenant_id}::uuid, ${EFFECT_PROVIDER},
          ${`stripe_financial:${effect.kind}`}, ${effect.eventKey},
          ${payload}::jsonb, 'processed', CURRENT_TIMESTAMP
        )
        RETURNING id
      `);
  oneWrite(rows, 'Stripe effect ledger write was not durable');
  effect.rowId = rows[0].id;
}

function uniqueEffect(
  effects: Effect[],
  kind: EffectKind,
  effectId: string,
): Effect | undefined {
  const matches = effects.filter(
    (effect) => effect.kind === kind && effect.effectId === effectId,
  );
  if (matches.length > 1) return fail('Stripe effect identity is not unique');
  return matches[0];
}

function sumEffects(effects: Effect[], kind: EffectKind): bigint {
  return effects
    .filter((effect) => effect.kind === kind)
    .reduce((sum, effect) => sum + effect.active, 0n);
}

function effectiveReversal(
  original: bigint,
  refunded: bigint,
  disputed: bigint,
): bigint {
  const total = refunded + disputed;
  return total < original ? total : original;
}

/** Reserve the exact unpaid subscription balance before any Stripe side effect. */
export async function reserveStripeSubscriptionInTransaction(
  tx: Tx,
  dto: ReserveStripeSubscriptionDto,
) {
  const invoices = await tx.$queryRaw<ReservationInvoice[]>(Prisma.sql`
    SELECT invoice.total_amount::numeric(10, 2)::text AS total_amount,
      invoice.currency, invoice.status
    FROM public.subscription_invoices AS invoice
    WHERE invoice.id = ${dto.invoice_id}::uuid
      AND invoice.tenant_id = ${dto.tenant_id}::uuid
    FOR UPDATE
  `);
  const invoice = invoices[0];
  if (!invoice) return { outcome: 'not_found' as const };
  const invoiceStatus = (invoice.status ?? '').toLowerCase();
  if (['cancelled', 'void', 'refunded'].includes(invoiceStatus)) {
    return { outcome: 'not_payable' as const };
  }
  const invoiceCurrency = currency(invoice.currency);
  const mismatches = await tx.$queryRaw<Array<{ present: boolean }>>(Prisma.sql`
    SELECT EXISTS (
      SELECT 1 FROM public.subscription_payments AS payment
      WHERE payment.invoice_id = ${dto.invoice_id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
        AND payment.status = 'completed'
        AND upper(COALESCE(payment.currency, 'USD')) <> ${invoiceCurrency}
    ) AS present
  `);
  if (mismatches[0]?.present) fail('completed payment currency mismatch');

  const coverageRows = await tx.$queryRaw<Array<{ amount: string }>>(Prisma.sql`
    SELECT COALESCE(sum(payment.amount), 0)::numeric(10, 2)::text AS amount
    FROM public.subscription_payments AS payment
    WHERE payment.invoice_id = ${dto.invoice_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.status = 'completed'
      AND upper(COALESCE(payment.currency, 'USD')) = ${invoiceCurrency}
  `);
  const total = moneyCents(invoice.total_amount, 'subscription invoice total');
  const covered = moneyCents(
    coverageRows[0]?.amount,
    'completed subscription coverage',
  );
  const outstanding = total - covered;
  if (outstanding <= 0n) {
    const paid = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE public.subscription_invoices AS invoice
      SET status = 'paid', paid_at = COALESCE(invoice.paid_at, CURRENT_TIMESTAMP),
          updated_at = CURRENT_TIMESTAMP
      WHERE invoice.id = ${dto.invoice_id}::uuid
        AND invoice.tenant_id = ${dto.tenant_id}::uuid
      RETURNING invoice.id
    `);
    oneWrite(paid, 'subscription invoice paid state was not durable');
    return { outcome: 'not_payable' as const };
  }
  if (invoiceStatus === 'paid') {
    const repaired = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE public.subscription_invoices AS invoice
      SET status = 'partial', paid_at = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE invoice.id = ${dto.invoice_id}::uuid
        AND invoice.tenant_id = ${dto.tenant_id}::uuid
        AND lower(COALESCE(invoice.status, '')) = 'paid'
      RETURNING invoice.id
    `);
    oneWrite(repaired, 'stale subscription paid state was not repaired');
  }

  const pending = await tx.$queryRaw<PendingSubscriptionPayment[]>(Prisma.sql`
    SELECT payment.id, payment.payment_reference, payment.payment_method,
      payment.amount::numeric(10, 2)::text AS amount, payment.currency
    FROM public.subscription_payments AS payment
    WHERE payment.invoice_id = ${dto.invoice_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.status = 'pending'
    ORDER BY payment.created_at, payment.id
    FOR UPDATE
  `);
  if (pending.length > 1)
    fail('subscription invoice has competing reservations');
  const existing = pending[0];
  if (existing) {
    const reference = existing.payment_reference?.trim() ?? '';
    const response = {
      payment_id: existing.id,
      payment_reference: reference,
      amount: moneyText(moneyCents(existing.amount, 'reservation amount')),
      currency: currency(existing.currency),
    };
    if (
      existing.payment_method.toLowerCase() === 'card' &&
      reference.startsWith('stripe-reservation:') &&
      reference.length > 'stripe-reservation:'.length
    ) {
      return {
        outcome: 'resume' as const,
        ...response,
        reservation_key: reference.slice('stripe-reservation:'.length),
      };
    }
    if (existing.payment_method.toLowerCase() === 'card' && reference) {
      return { outcome: 'recover' as const, ...response };
    }
    return { outcome: 'in_progress' as const };
  }

  const amount = moneyText(outstanding);
  const inserted = await tx.$queryRaw<PendingSubscriptionPayment[]>(Prisma.sql`
    WITH identity AS (SELECT gen_random_uuid() AS id)
    INSERT INTO public.subscription_payments (
      id, tenant_id, invoice_id, amount, currency, payment_method,
      payment_reference, status, created_at
    )
    SELECT identity.id, ${dto.tenant_id}::uuid, ${dto.invoice_id}::uuid,
      ${amount}::numeric(10, 2), ${invoiceCurrency}, 'card',
      'stripe-reservation:' || identity.id::text, 'pending', CURRENT_TIMESTAMP
    FROM identity
    RETURNING id, payment_reference, payment_method,
      amount::numeric(10, 2)::text AS amount, currency
  `);
  if (inserted.length !== 1 || !inserted[0].payment_reference) {
    return fail('Stripe subscription reservation was not durable');
  }
  return {
    outcome: 'reserved' as const,
    payment_id: inserted[0].id,
    payment_reference: inserted[0].payment_reference,
    reservation_key: inserted[0].id,
    amount: moneyText(moneyCents(inserted[0].amount, 'reservation amount')),
    currency: currency(inserted[0].currency),
  };
}

/** Claim a Stripe subscription transition and derive invoice coverage atomically. */
export async function reconcileStripeSubscriptionInTransaction(
  tx: Tx,
  dto: ReconcileStripeSubscriptionDto,
) {
  const candidates = await tx.$queryRaw<ReconcileCandidate[]>(Prisma.sql`
    SELECT payment.id, payment.invoice_id
    FROM public.subscription_payments AS payment
    WHERE payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.payment_reference = ${dto.payment_reference}
      AND payment.status = ${dto.from_status}
    ORDER BY payment.id
  `);
  if (candidates.length === 0) return { applied: false };
  if (candidates.length !== 1)
    fail('Stripe subscription reference is not unique');
  const candidate = candidates[0];

  if (!candidate.invoice_id) {
    const updated = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE public.subscription_payments AS payment
      SET status = ${dto.status}, processed_at = CURRENT_TIMESTAMP
      WHERE payment.id = ${candidate.id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
        AND payment.invoice_id IS NULL
        AND payment.payment_reference = ${dto.payment_reference}
        AND payment.status = ${dto.from_status}
      RETURNING payment.id
    `);
    return {
      applied: updated.length === 1,
      payment_status: dto.status,
      invoice_status: null,
    };
  }

  const invoices = await tx.$queryRaw<SubscriptionInvoice[]>(Prisma.sql`
    SELECT invoice.total_amount::numeric(10, 2)::text AS total_amount,
      invoice.currency, invoice.status, invoice.line_items
    FROM public.subscription_invoices AS invoice
    WHERE invoice.id = ${candidate.invoice_id}::uuid
      AND invoice.tenant_id = ${dto.tenant_id}::uuid
    FOR UPDATE
  `);
  const invoice = invoices[0];
  if (!invoice) fail('linked Stripe subscription invoice was not found');
  const locked = await tx.$queryRaw<LockedSubscriptionPayment[]>(Prisma.sql`
    SELECT payment.currency
    FROM public.subscription_payments AS payment
    WHERE payment.id = ${candidate.id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.invoice_id = ${candidate.invoice_id}::uuid
      AND payment.payment_reference = ${dto.payment_reference}
      AND payment.status = ${dto.from_status}
    FOR UPDATE
  `);
  if (!locked[0]) return { applied: false };
  const invoiceCurrency = currency(invoice.currency);
  if (currency(locked[0].currency) !== invoiceCurrency) {
    fail('Stripe subscription currency mismatch');
  }
  if (dto.status !== StripeSubscriptionTargetStatus.COMPLETED) {
    const updated = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE public.subscription_payments AS payment
      SET status = ${dto.status}, processed_at = CURRENT_TIMESTAMP
      WHERE payment.id = ${candidate.id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
        AND payment.invoice_id = ${candidate.invoice_id}::uuid
        AND payment.status = ${dto.from_status}
      RETURNING payment.id
    `);
    return {
      applied: updated.length === 1,
      payment_status: dto.status,
      invoice_status: invoice.status,
    };
  }

  const beforeRows = await tx.$queryRaw<Array<{ amount: string }>>(Prisma.sql`
    SELECT COALESCE(sum(payment.amount), 0)::numeric(10, 2)::text AS amount
    FROM public.subscription_payments AS payment
    WHERE payment.invoice_id = ${candidate.invoice_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.status = 'completed'
      AND upper(COALESCE(payment.currency, 'USD')) = ${invoiceCurrency}
  `);
  const before = moneyCents(beforeRows[0]?.amount, 'subscription coverage');
  const total = moneyCents(invoice.total_amount, 'subscription invoice total');
  const invoiceStatus = (invoice.status ?? '').toLowerCase();
  if (
    ['cancelled', 'void', 'refunded'].includes(invoiceStatus) ||
    (invoiceStatus === 'paid' && before >= total)
  ) {
    const refund = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE public.subscription_payments AS payment
      SET status = 'refund_required', processed_at = CURRENT_TIMESTAMP
      WHERE payment.id = ${candidate.id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
        AND payment.invoice_id = ${candidate.invoice_id}::uuid
        AND payment.status = ${dto.from_status}
      RETURNING payment.id
    `);
    return {
      applied: refund.length === 1,
      payment_status: 'refund_required',
      invoice_status: invoice.status,
      completed_coverage: moneyText(before),
    };
  }

  const completed = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    UPDATE public.subscription_payments AS payment
    SET status = 'completed', processed_at = CURRENT_TIMESTAMP
    WHERE payment.id = ${candidate.id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.invoice_id = ${candidate.invoice_id}::uuid
      AND payment.status = ${dto.from_status}
    RETURNING payment.id
  `);
  if (completed.length !== 1) return { applied: false };
  const mismatch = await tx.$queryRaw<Array<{ present: boolean }>>(Prisma.sql`
    SELECT EXISTS (
      SELECT 1 FROM public.subscription_payments AS payment
      WHERE payment.invoice_id = ${candidate.invoice_id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
        AND payment.status = 'completed'
        AND upper(COALESCE(payment.currency, 'USD')) <> ${invoiceCurrency}
    ) AS present
  `);
  if (mismatch[0]?.present) fail('completed payment currency mismatch');
  const coverageRows = await tx.$queryRaw<Array<{ amount: string }>>(Prisma.sql`
    SELECT COALESCE(sum(payment.amount), 0)::numeric(10, 2)::text AS amount
    FROM public.subscription_payments AS payment
    WHERE payment.invoice_id = ${candidate.invoice_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.status = 'completed'
      AND upper(COALESCE(payment.currency, 'USD')) = ${invoiceCurrency}
  `);
  const coverage = moneyCents(coverageRows[0]?.amount, 'subscription coverage');
  const nextInvoiceStatus = coverage >= total ? 'paid' : 'partial';
  const derived = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    UPDATE public.subscription_invoices AS invoice
    SET status = ${nextInvoiceStatus},
        paid_at = CASE WHEN ${nextInvoiceStatus} = 'paid'
          THEN COALESCE(invoice.paid_at, CURRENT_TIMESTAMP) ELSE NULL END,
        updated_at = CURRENT_TIMESTAMP
    WHERE invoice.id = ${candidate.invoice_id}::uuid
      AND invoice.tenant_id = ${dto.tenant_id}::uuid
    RETURNING invoice.id
  `);
  oneWrite(derived, 'subscription invoice coverage was not durable');
  const planActivated =
    nextInvoiceStatus === 'paid'
      ? await activatePaidPlanCheckoutInTransaction(
          tx,
          dto.tenant_id,
          invoice.total_amount,
          invoice.line_items,
        )
      : false;
  return {
    applied: true,
    payment_status: 'completed',
    invoice_status: nextInvoiceStatus,
    completed_coverage: moneyText(coverage),
    plan_activated: planActivated,
  };
}

async function lockedFinancialContext(
  tx: Tx,
  dto: ApplyStripeFinancialEffectDto,
): Promise<{
  invoiceId: string | null;
  sourceStatus: string;
  original: bigint;
  paymentCurrency: string | null;
  metadata: Record<string, unknown>;
  seedRefunded: bigint;
}> {
  if (dto.payment_domain === StripeFinancialPaymentDomain.FEE) {
    const rows = await tx.$queryRaw<FeeContext[]>(Prisma.sql`
      SELECT payment.invoice_id, payment.status,
        payment.amount::numeric(15, 2)::text AS amount, payment.metadata
      FROM public.payments AS payment
      WHERE payment.id = ${dto.payment_id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
      FOR UPDATE
    `);
    const row = rows[0];
    if (!row) return fail('Stripe fee payment was not found');
    if (!['completed', 'refunded'].includes(row.status)) {
      return fail('Stripe fee payment is not financially settled');
    }
    const original = moneyCents(row.amount, 'Stripe fee payment amount');
    if (
      moneyCents(dto.original_amount, 'Stripe original amount') !== original
    ) {
      return fail('Stripe original amount does not match the fee payment');
    }
    const metadata = isRecord(row.metadata) ? row.metadata : {};
    const legacy =
      row.status === 'refunded'
        ? original
        : legacyMoneyCents(metadata.refunded_amount);
    return {
      invoiceId: row.invoice_id,
      sourceStatus: row.status,
      original,
      paymentCurrency: null,
      metadata,
      seedRefunded: legacy < original ? legacy : original,
    };
  }

  const rows = await tx.$queryRaw<SubscriptionContext[]>(Prisma.sql`
    SELECT payment.invoice_id, payment.status,
      payment.amount::numeric(10, 2)::text AS amount, payment.currency
    FROM public.subscription_payments AS payment
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
    FOR UPDATE
  `);
  const row = rows[0];
  if (!row) return fail('Stripe subscription payment was not found');
  if (
    !['completed', 'refunded', 'refund_required', 'disputed'].includes(
      row.status,
    )
  ) {
    return fail('Stripe subscription payment is not financially settled');
  }
  const original = moneyCents(dto.original_amount, 'Stripe original amount');
  const current = moneyCents(row.amount, 'Stripe subscription payment amount');
  if (current > original) {
    return fail('subscription payment exceeds its Stripe capture');
  }
  return {
    invoiceId: row.invoice_id,
    sourceStatus: row.status,
    original,
    paymentCurrency: row.currency,
    metadata: {},
    seedRefunded: row.status === 'refunded' ? original : original - current,
  };
}

/** Book refund/dispute deltas through applied webhook_logs in the same tx. */
export async function applyStripeFinancialEffectInTransaction(
  tx: Tx,
  dto: ApplyStripeFinancialEffectDto,
) {
  if (
    dto.effect_type !== StripeFinancialEffectType.DISPUTE &&
    typeof dto.refunded_amount !== 'string'
  ) {
    fail('authoritative Stripe refunded amount is required');
  }
  if (
    dto.effect_type === StripeFinancialEffectType.DISPUTE &&
    typeof dto.dispute_amount !== 'string'
  ) {
    fail('Stripe dispute target amount is required');
  }
  if (
    dto.effect_type === StripeFinancialEffectType.REFUND &&
    dto.effect_id !== 'charge_refunds'
  ) {
    fail('Stripe refund aggregate identity is invalid');
  }

  const context = await lockedFinancialContext(tx, dto);
  const stored = await tx.$queryRaw<StoredEffectRow[]>(Prisma.sql`
    SELECT log.id, log.event_id, log.payload
    FROM public.webhook_logs AS log
    WHERE log.tenant_id = ${dto.tenant_id}::uuid
      AND log.provider = ${EFFECT_PROVIDER}
      AND log.payload->>'payment_domain' = ${dto.payment_domain}
      AND log.payload->>'payment_id' = ${dto.payment_id}
    ORDER BY log.event_id
    FOR UPDATE
  `);
  const effects = stored.map((row) => parseEffect(row, dto));
  for (const effect of effects) {
    if (effect.original !== context.original) {
      fail('Stripe effect original amount changed between deliveries');
    }
  }

  let aggregate = uniqueEffect(effects, 'refund_aggregate', 'charge_refunds');
  if (!aggregate) {
    aggregate = {
      eventKey: effectKey(dto, 'refund_aggregate', 'charge_refunds'),
      kind: 'refund_aggregate',
      effectId: 'charge_refunds',
      active: context.seedRefunded,
      state: context.seedRefunded > 0n ? 'active' : 'none',
      providerStatus: 'legacy_seed',
      failureReason: null,
      lastEventId: dto.event_id,
      original: context.original,
    };
    await persistEffect(tx, dto, aggregate);
    effects.push(aggregate);
  }

  const previousRefunded = aggregate.active;
  const previousDisputed = sumEffects(effects, 'dispute');
  const previousEffective = effectiveReversal(
    context.original,
    previousRefunded,
    previousDisputed,
  );

  if (typeof dto.refunded_amount === 'string') {
    const refunded = moneyCents(dto.refunded_amount, 'Stripe refunded amount');
    if (refunded > context.original) {
      fail('Stripe refunded amount exceeds the payment');
    }
    aggregate.active = refunded;
    aggregate.state = refunded > 0n ? 'active' : 'none';
    aggregate.providerStatus = dto.provider_status ?? null;
    aggregate.failureReason = dto.failure_reason ?? null;
    aggregate.lastEventId = dto.event_id;
    await persistEffect(tx, dto, aggregate);
  }

  let effectiveProviderStatus = dto.provider_status ?? null;
  if (dto.effect_type === StripeFinancialEffectType.REFUND_FAILURE) {
    let failure = uniqueEffect(effects, 'refund_failure', dto.effect_id);
    if (!failure) {
      failure = {
        eventKey: effectKey(dto, 'refund_failure', dto.effect_id),
        kind: 'refund_failure',
        effectId: dto.effect_id,
        active: 0n,
        state: 'failed',
        providerStatus: dto.provider_status ?? null,
        failureReason: dto.failure_reason ?? null,
        lastEventId: dto.event_id,
        original: context.original,
      };
      effects.push(failure);
    } else {
      failure.providerStatus = dto.provider_status ?? null;
      failure.failureReason = dto.failure_reason ?? null;
      failure.lastEventId = dto.event_id;
    }
    await persistEffect(tx, dto, failure);
  } else if (dto.effect_type === StripeFinancialEffectType.DISPUTE) {
    const target = moneyCents(dto.dispute_amount, 'Stripe dispute amount');
    if (target > context.original) fail('Stripe dispute exceeds the payment');
    let dispute = uniqueEffect(effects, 'dispute', dto.effect_id);
    if (!dispute) {
      dispute = {
        eventKey: effectKey(dto, 'dispute', dto.effect_id),
        kind: 'dispute',
        effectId: dto.effect_id,
        active: target,
        state: target > 0n ? 'withdrawn' : 'reinstated',
        providerStatus: dto.provider_status ?? null,
        failureReason: null,
        lastEventId: dto.event_id,
        original: context.original,
      };
      effects.push(dispute);
    } else if (!(
      dispute.providerStatus &&
      TERMINAL_DISPUTE.has(dispute.providerStatus) &&
      !(dto.provider_status && TERMINAL_DISPUTE.has(dto.provider_status))
    )) {
      dispute.active = target;
      dispute.state = target > 0n ? 'withdrawn' : 'reinstated';
      dispute.providerStatus = dto.provider_status ?? null;
      dispute.lastEventId = dto.event_id;
    }
    effectiveProviderStatus = dispute.providerStatus;
    await persistEffect(tx, dto, dispute);
  }

  const refunded = aggregate.active;
  const disputed = sumEffects(effects, 'dispute');
  const effective = effectiveReversal(context.original, refunded, disputed);
  const delta = effective - previousEffective;
  const paymentAmount = context.original - effective;
  const financialState =
    effective === 0n
      ? 'completed'
      : refunded >= context.original
        ? 'refunded'
        : effective >= context.original && disputed > 0n
          ? 'disputed'
          : refunded > 0n && disputed > 0n
            ? 'partially_refunded_disputed'
            : disputed > 0n
              ? 'partially_disputed'
              : 'partially_refunded';

  let paymentStatus: string;
  let invoiceStatus: string | null = null;
  let invoiceAmountPaid: bigint | null = null;
  if (dto.payment_domain === StripeFinancialPaymentDomain.FEE) {
    paymentStatus = refunded >= context.original ? 'refunded' : 'completed';
    if (context.invoiceId) {
      const invoiceRows = await tx.$queryRaw<
        Array<{ amount_paid: string; total_amount: string }>
      >(Prisma.sql`
        SELECT COALESCE(invoice.amount_paid, 0)::numeric(15, 2)::text AS amount_paid,
          invoice.total_amount::numeric(15, 2)::text AS total_amount
        FROM public.invoices AS invoice
        WHERE invoice.id = ${context.invoiceId}::uuid
          AND invoice.tenant_id = ${dto.tenant_id}::uuid
        FOR UPDATE
      `);
      const invoice = invoiceRows[0];
      if (!invoice) fail('linked Stripe fee invoice was not found');
      invoiceAmountPaid =
        moneyCents(invoice.amount_paid, 'fee invoice paid amount') - delta;
      if (invoiceAmountPaid < 0n)
        fail('Stripe effect exceeds invoice paid amount');
      const invoiceTotal = moneyCents(
        invoice.total_amount,
        'fee invoice total',
      );
      invoiceStatus =
        invoiceAmountPaid >= invoiceTotal
          ? 'paid'
          : invoiceAmountPaid > 0n
            ? 'partial'
            : 'pending';
      if (delta !== 0n) {
        const updated = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          UPDATE public.invoices AS invoice
          SET amount_paid = ${moneyText(invoiceAmountPaid)}::numeric(15, 2),
              status = ${invoiceStatus}, updated_at = CURRENT_TIMESTAMP
          WHERE invoice.id = ${context.invoiceId}::uuid
            AND invoice.tenant_id = ${dto.tenant_id}::uuid
          RETURNING invoice.id
        `);
        oneWrite(updated, 'Stripe fee invoice reversal was not durable');
      }
    }
    const metadata = JSON.stringify({
      stripe_event_id: dto.event_id,
      refunded_amount: moneyText(refunded),
      stripe_disputed_amount: moneyText(disputed),
      stripe_financial_state: financialState,
      stripe_provider_status: effectiveProviderStatus,
    });
    const updated = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE public.payments AS payment
      SET status = ${paymentStatus},
          metadata = COALESCE(payment.metadata, '{}'::jsonb) || ${metadata}::jsonb,
          updated_at = CURRENT_TIMESTAMP
      WHERE payment.id = ${dto.payment_id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
      RETURNING payment.id
    `);
    oneWrite(updated, 'Stripe fee payment reversal was not durable');
  } else {
    paymentStatus =
      refunded >= context.original
        ? 'refunded'
        : effective >= context.original && disputed > 0n
          ? 'disputed'
          : context.sourceStatus === 'refund_required'
            ? 'refund_required'
            : 'completed';
    const updated = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE public.subscription_payments AS payment
      SET amount = ${moneyText(paymentAmount)}::numeric(10, 2),
          status = ${paymentStatus}, processed_at = CURRENT_TIMESTAMP
      WHERE payment.id = ${dto.payment_id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
      RETURNING payment.id
    `);
    oneWrite(updated, 'Stripe subscription reversal was not durable');

    if (context.invoiceId && context.sourceStatus !== 'refund_required') {
      const invoiceRows = await tx.$queryRaw<SubscriptionInvoice[]>(Prisma.sql`
        SELECT invoice.total_amount::numeric(10, 2)::text AS total_amount,
          invoice.currency, invoice.status
        FROM public.subscription_invoices AS invoice
        WHERE invoice.id = ${context.invoiceId}::uuid
          AND invoice.tenant_id = ${dto.tenant_id}::uuid
        FOR UPDATE
      `);
      const invoice = invoiceRows[0];
      if (!invoice) fail('linked Stripe subscription invoice was not found');
      const invoiceCurrency = currency(invoice.currency);
      if (currency(context.paymentCurrency) !== invoiceCurrency) {
        fail('Stripe subscription currency mismatch');
      }
      const mismatch = await tx.$queryRaw<Array<{ present: boolean }>>(
        Prisma.sql`
          SELECT EXISTS (
            SELECT 1 FROM public.subscription_payments AS payment
            WHERE payment.invoice_id = ${context.invoiceId}::uuid
              AND payment.tenant_id = ${dto.tenant_id}::uuid
              AND payment.status = 'completed'
              AND upper(COALESCE(payment.currency, 'USD')) <> ${invoiceCurrency}
          ) AS present
        `,
      );
      if (mismatch[0]?.present) fail('completed payment currency mismatch');
      const coverageRows = await tx.$queryRaw<Array<{ amount: string }>>(
        Prisma.sql`
          SELECT COALESCE(sum(payment.amount), 0)::numeric(10, 2)::text AS amount
          FROM public.subscription_payments AS payment
          WHERE payment.invoice_id = ${context.invoiceId}::uuid
            AND payment.tenant_id = ${dto.tenant_id}::uuid
            AND payment.status = 'completed'
            AND upper(COALESCE(payment.currency, 'USD')) = ${invoiceCurrency}
        `,
      );
      const coverage = moneyCents(
        coverageRows[0]?.amount,
        'subscription coverage',
      );
      const total = moneyCents(
        invoice.total_amount,
        'subscription invoice total',
      );
      invoiceStatus =
        coverage <= 0n ? 'refunded' : coverage >= total ? 'paid' : 'partial';
      const derived = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        UPDATE public.subscription_invoices AS invoice
        SET status = ${invoiceStatus},
            paid_at = CASE WHEN ${invoiceStatus} = 'paid'
              THEN COALESCE(invoice.paid_at, CURRENT_TIMESTAMP) ELSE NULL END,
            updated_at = CURRENT_TIMESTAMP
        WHERE invoice.id = ${context.invoiceId}::uuid
          AND invoice.tenant_id = ${dto.tenant_id}::uuid
        RETURNING invoice.id
      `);
      oneWrite(derived, 'Stripe subscription invoice reversal was not durable');
    }
  }

  return {
    outcome: delta === 0n ? ('unchanged' as const) : ('applied' as const),
    payment_status: paymentStatus,
    invoice_status: invoiceStatus,
    original_amount: moneyText(context.original),
    refunded_amount: moneyText(refunded),
    disputed_amount: moneyText(disputed),
    effective_reversal: moneyText(effective),
    payment_amount: moneyText(paymentAmount),
    invoice_amount_paid:
      invoiceAmountPaid === null ? null : moneyText(invoiceAmountPaid),
  };
}
