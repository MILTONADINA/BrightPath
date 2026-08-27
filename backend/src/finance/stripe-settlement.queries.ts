import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  ApplyStripeFinancialEffectDto,
  ReconcileStripeSubscriptionDto,
  ReserveStripeSubscriptionDto,
} from './dto/stripe-settlement.dto';
import {
  StripeFinancialEffectType,
  StripeFinancialPaymentDomain,
  StripeProviderSource,
  StripeSubscriptionTargetStatus,
} from './dto/stripe-settlement.dto';
import { activatePaidPlanCheckoutInTransaction } from './paid-plan-checkout-activation.helper';
import {
  isProviderPayableInvoiceStatus,
  isProviderRepairablePaidStatus,
} from './provider-invoice-payability';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { FinanceRelationIntegrityException } from './finance-relation-integrity-preflight.helper';
import { reverseCapturedFeeAllocations } from './captured-cash-quarantine.helper';
import { paymentRelationMismatchSql } from './finance-organization-scope.helper';
import { exactManualRefundCents } from './refund-allocation-reversal.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  exactJsonMoneyOrNull,
  jsonbArrayOrEmpty,
} from './finance-jsonb-sql.helper';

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

type ReconcileCandidate = {
  id: string;
  invoice_id: string | null;
  status: string;
};
type LockedSubscriptionPayment = { currency: string | null; amount: string };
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
  currency: string | null;
  metadata: unknown;
  payment_method: string | null;
};

type SubscriptionContext = {
  invoice_id: string | null;
  status: string;
  amount: string;
  currency: string | null;
  payment_method: string | null;
};

type StoredEffectRow = {
  id: string;
  tenant_id: string;
  event_id: string;
  provider: string;
  event_type: string;
  status: string;
  error_message: string | null;
  payload: unknown;
};
type LegacyEffectRow = {
  effect_type: string;
  effect_id: string;
  active_amount: string;
  state: string;
  provider_status: string | null;
  failure_reason: string | null;
  last_event_id: string;
};
type FeeAllocationRow = {
  id: string;
  tenant_id: string;
  invoice_id: string;
  amount: string;
};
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
const STRIPE_EFFECT_LEDGER_MIGRATION =
  '20260814120000_atomic_stripe_financial_lifecycle.sql';
const MONEY = /^(?:0|[1-9]\d*)\.\d{2}$/;
const TERMINAL_DISPUTE = new Set(['won', 'lost', 'warning_closed']);
const EFFECT_PAYLOAD_KEYS = [
  'active_amount',
  'effect_id',
  'effect_type',
  'failure_reason',
  'last_event_id',
  'original_amount',
  'payment_domain',
  'payment_id',
  'provider_currency',
  'provider_livemode',
  'provider_source',
  'provider_status',
  'state',
  'tenant_id',
  'version',
] as const;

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

function optionalMoneyCents(value: unknown): bigint | null {
  try {
    return moneyCents(value, 'stored Stripe payment amount');
  } catch {
    return null;
  }
}

function optionalCurrency(value: string | null): string | null {
  return typeof value === 'string' && /^[A-Z]{3}$/.test(value) ? value : null;
}

function exactProviderCurrency(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Z]{3}$/.test(value)) {
    return fail('Stripe provider currency was not canonical');
  }
  return value;
}

function oneWrite(rows: Array<{ id: string }>, message: string): void {
  if (rows.length !== 1) fail(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function hasExactKeys(
  value: Record<string, unknown>,
  expected: readonly string[],
): boolean {
  const actual = Object.keys(value).sort();
  return (
    actual.length === expected.length &&
    actual.every((key, index) => key === expected[index])
  );
}

function currency(value: string | null): string {
  const normalized = (value ?? 'USD').toUpperCase();
  if (!/^[A-Z]{3}$/.test(normalized)) return fail('invalid ledger currency');
  return normalized;
}

function assertPlatformStripeSubscriptionProvenance(
  dto: ReconcileStripeSubscriptionDto,
): void {
  const secret = process.env.STRIPE_SECRET_KEY?.trim() ?? '';
  const expectedLivemode = secret.startsWith('sk_live_')
    ? true
    : secret.startsWith('sk_test_')
      ? false
      : null;
  if (
    dto.provider_source !== 'platform' ||
    typeof dto.provider_livemode !== 'boolean' ||
    expectedLivemode === null ||
    dto.provider_livemode !== expectedLivemode
  ) {
    fail('Stripe subscription platform provenance could not be established');
  }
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

function effectPrefix(dto: ApplyStripeFinancialEffectDto): string {
  return ['v1', dto.tenant_id, dto.payment_domain, dto.payment_id, ''].join(
    ':',
  );
}

function parseEffect(
  row: StoredEffectRow,
  dto: ApplyStripeFinancialEffectDto,
): Effect {
  if (!isRecord(row.payload)) return fail('Stripe effect ledger is malformed');
  const p = row.payload;
  if (
    row.provider !== EFFECT_PROVIDER ||
    row.tenant_id !== dto.tenant_id ||
    row.status !== 'processed' ||
    row.error_message !== null ||
    !hasExactKeys(p, EFFECT_PAYLOAD_KEYS) ||
    p.version !== 1 ||
    p.tenant_id !== dto.tenant_id ||
    p.payment_domain !== dto.payment_domain ||
    p.payment_id !== dto.payment_id ||
    (p.effect_type !== 'refund_aggregate' &&
      p.effect_type !== 'refund_failure' &&
      p.effect_type !== 'dispute') ||
    typeof p.effect_id !== 'string' ||
    typeof p.state !== 'string' ||
    typeof p.last_event_id !== 'string' ||
    p.provider_currency !== dto.provider_currency ||
    p.provider_livemode !== dto.provider_livemode ||
    p.provider_source !== dto.provider_source ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(p.effect_id) ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(p.last_event_id) ||
    !(
      p.provider_status === null ||
      (typeof p.provider_status === 'string' &&
        p.provider_status.length > 0 &&
        p.provider_status.length <= 100)
    ) ||
    !(
      p.failure_reason === null ||
      (typeof p.failure_reason === 'string' &&
        p.failure_reason.length > 0 &&
        p.failure_reason.length <= 500)
    )
  ) {
    return fail('Stripe effect ledger identity is malformed');
  }
  const expectedKey = effectKey(dto, p.effect_type, p.effect_id);
  if (
    row.event_id !== expectedKey ||
    row.event_type !== `stripe_financial:${p.effect_type}` ||
    (p.effect_type === 'refund_aggregate' &&
      (p.effect_id !== 'charge_refunds' ||
        !['none', 'active'].includes(p.state))) ||
    (p.effect_type === 'refund_failure' &&
      (p.state !== 'failed' || p.active_amount !== '0.00')) ||
    (p.effect_type === 'dispute' &&
      !['withdrawn', 'reinstated'].includes(p.state))
  ) {
    return fail('Stripe effect ledger identity does not match its durable key');
  }
  const active = moneyCents(p.active_amount, 'Stripe effect active amount');
  if (
    (p.state === 'none' && active !== 0n) ||
    (p.state === 'active' && active === 0n) ||
    (p.state === 'reinstated' && active !== 0n) ||
    (p.state === 'withdrawn' && active === 0n)
  ) {
    return fail('Stripe effect ledger state contradicts its amount');
  }
  return {
    rowId: row.id,
    eventKey: expectedKey,
    kind: p.effect_type,
    effectId: p.effect_id,
    active,
    state: p.state,
    providerStatus:
      typeof p.provider_status === 'string' ? p.provider_status : null,
    failureReason:
      typeof p.failure_reason === 'string' ? p.failure_reason : null,
    lastEventId: p.last_event_id,
    original: moneyCents(p.original_amount, 'Stripe effect original amount'),
  };
}

function parseLegacyEffect(
  row: LegacyEffectRow,
  dto: ApplyStripeFinancialEffectDto,
  original: bigint,
): Effect {
  if (
    !['refund_aggregate', 'refund_failure', 'dispute'].includes(
      row.effect_type,
    ) ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(row.effect_id) ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(row.last_event_id) ||
    !(
      row.provider_status === null ||
      (row.provider_status.length > 0 && row.provider_status.length <= 100)
    ) ||
    !(
      row.failure_reason === null ||
      (row.failure_reason.length > 0 && row.failure_reason.length <= 500)
    )
  ) {
    return fail('Legacy Stripe effect ledger identity is malformed');
  }
  const kind = row.effect_type as EffectKind;
  const active = moneyCents(
    row.active_amount,
    'legacy Stripe effect active amount',
  );
  if (
    active > original ||
    (kind === 'refund_aggregate' &&
      (row.effect_id !== 'charge_refunds' ||
        !['none', 'active'].includes(row.state))) ||
    (kind === 'refund_failure' && (row.state !== 'failed' || active !== 0n)) ||
    (kind === 'dispute' && !['withdrawn', 'reinstated'].includes(row.state)) ||
    (row.state === 'none' && active !== 0n) ||
    (row.state === 'active' && active === 0n) ||
    (row.state === 'reinstated' && active !== 0n) ||
    (row.state === 'withdrawn' && active === 0n)
  ) {
    return fail('Legacy Stripe effect ledger state is contradictory');
  }
  return {
    eventKey: effectKey(dto, kind, row.effect_id),
    kind,
    effectId: row.effect_id,
    active,
    state: row.state,
    providerStatus: row.provider_status,
    failureReason: row.failure_reason,
    lastEventId: row.last_event_id,
    original,
  };
}

async function readLegacyEffects(
  tx: Tx,
  dto: ApplyStripeFinancialEffectDto,
  original: bigint,
): Promise<Effect[]> {
  const rows = await requireAppliedSchema(
    'Stripe financial-effect reconciliation',
    STRIPE_EFFECT_LEDGER_MIGRATION,
    () =>
      tx.$queryRaw<LegacyEffectRow[]>(Prisma.sql`
        SELECT effect.effect_type, effect.effect_id,
          effect.active_amount::numeric(15, 2)::text AS active_amount,
          effect.state, effect.provider_status, effect.failure_reason,
          effect.last_event_id
        FROM public.stripe_financial_effects AS effect
        WHERE effect.tenant_id = ${dto.tenant_id}::uuid
          AND effect.payment_domain = ${dto.payment_domain}
          AND effect.payment_id = ${dto.payment_id}::uuid
        ORDER BY effect.effect_type, effect.effect_id
        FOR UPDATE
      `),
  );
  const effects = rows.map((row) => parseLegacyEffect(row, dto, original));
  const identities = new Set<string>();
  for (const effect of effects) {
    const identity = `${effect.kind}:${effect.effectId}`;
    if (identities.has(identity)) {
      fail('Legacy Stripe effect identity is not unique');
    }
    identities.add(identity);
  }
  return effects;
}

function mergeLegacyEffects(current: Effect[], legacy: Effect[]): Effect[] {
  const merged = [...current];
  for (const predecessor of legacy) {
    if (
      !merged.some(
        (effect) =>
          effect.kind === predecessor.kind &&
          effect.effectId === predecessor.effectId,
      )
    ) {
      merged.push(predecessor);
    }
  }
  return merged;
}

function effectPayload(dto: ApplyStripeFinancialEffectDto, effect: Effect) {
  return JSON.stringify({
    version: 1,
    tenant_id: dto.tenant_id,
    payment_domain: dto.payment_domain,
    payment_id: dto.payment_id,
    provider_currency: dto.provider_currency,
    provider_livemode: dto.provider_livemode,
    provider_source: dto.provider_source,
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
  manual: bigint,
  refunded: bigint,
  disputed: bigint,
): bigint {
  const total = manual + refunded + disputed;
  return total < original ? total : original;
}

function stripeFinancialState(
  original: bigint,
  manual: bigint,
  refunded: bigint,
  disputed: bigint,
): string {
  const effective = effectiveReversal(original, manual, refunded, disputed);
  if (effective === 0n) return 'completed';
  if (manual + refunded >= original) return 'refunded';
  if (effective >= original && disputed > 0n) return 'disputed';
  if ((manual > 0n || refunded > 0n) && disputed > 0n) {
    return 'partially_refunded_disputed';
  }
  return disputed > 0n ? 'partially_disputed' : 'partially_refunded';
}

function stripeFeePaymentStatus(
  original: bigint,
  manual: bigint,
  refunded: bigint,
  disputed: bigint,
): string {
  const effective = effectiveReversal(original, manual, refunded, disputed);
  return manual + refunded >= original
    ? 'refunded'
    : effective >= original && disputed > 0n
      ? 'disputed'
      : 'completed';
}

async function assertFeeInvoiceEffectsOwned(
  tx: Tx,
  dto: ApplyStripeFinancialEffectDto,
  invoiceId: string,
  targetExpectedNet: bigint,
  targetOriginal: bigint,
  allowLegacyGross: boolean,
): Promise<void> {
  const refundedAmount = exactJsonMoneyOrNull(
    Prisma.sql`payment.metadata->'refunded_amount'`,
    Prisma.sql`payment.metadata->>'refunded_amount'`,
  );
  const disputedAmount = exactJsonMoneyOrNull(
    Prisma.sql`payment.metadata->'stripe_disputed_amount'`,
    Prisma.sql`payment.metadata->>'stripe_disputed_amount'`,
  );
  const manualAmount = Prisma.sql`CASE
    WHEN payment.metadata->>'manual_refund_version' = 'v1'
    THEN ${exactJsonMoneyOrNull(
      Prisma.sql`payment.metadata->'manual_refunded_amount'`,
      Prisma.sql`payment.metadata->>'manual_refunded_amount'`,
    )}
    ELSE 0::numeric
  END`;
  const rows = await tx.$queryRaw<Array<{ exact: boolean }>>(Prisma.sql`
    WITH locked_invoice AS MATERIALIZED (
      SELECT invoice.id, invoice.student_id, invoice.currency,
             COALESCE(invoice.amount_paid, 0) AS amount_paid
      FROM public.invoices AS invoice
      WHERE invoice.id = ${invoiceId}::uuid
        AND invoice.tenant_id = ${dto.tenant_id}::uuid
      FOR UPDATE OF invoice
    ),
    locked_allocations AS MATERIALIZED (
      SELECT allocation.id, allocation.payment_id, allocation.tenant_id,
             allocation.invoice_id, allocation.amount
      FROM public.payment_allocations AS allocation
      JOIN locked_invoice AS invoice ON invoice.id = allocation.invoice_id
      FOR UPDATE OF allocation
    ),
    locked_invoice_payments AS MATERIALIZED (
      SELECT payment.id, payment.invoice_id, payment.amount, payment.status,
             payment.metadata, payment.payment_method
      FROM public.payments AS payment
      JOIN locked_invoice AS invoice ON (
        payment.invoice_id = invoice.id
        OR EXISTS (
          SELECT 1 FROM locked_allocations AS allocation
          WHERE allocation.payment_id = payment.id
        )
        OR EXISTS (
          SELECT 1
          FROM jsonb_array_elements(${jsonbArrayOrEmpty(
            Prisma.sql`payment.metadata->'invoice_allocations'`,
          )}) AS entry(value)
          WHERE entry.value->>'invoice_id' = invoice.id::text
        )
      )
      WHERE payment.tenant_id = ${dto.tenant_id}::uuid
        AND payment.deleted_at IS NULL
        AND payment.status IN (
          'completed', 'paid', 'refunded', 'disputed'
        )
      FOR UPDATE OF payment
    ),
    locked_direct_payments AS MATERIALIZED (
      SELECT payment.id,
        CASE
          WHEN payment.payment_method = 'stripe'
            AND payment.metadata->>'stripe_financial_version' = 'v1'
          THEN CASE
            WHEN ${refundedAmount} IS NOT NULL
              AND ${disputedAmount} IS NOT NULL
              AND ${manualAmount} IS NOT NULL
            THEN GREATEST(
              payment.amount - LEAST(
                payment.amount,
                ${manualAmount} + ${refundedAmount} + ${disputedAmount}
              ),
              0
            )
            ELSE NULL::numeric
          END
          ELSE payment.amount
        END AS amount,
        payment.metadata
      FROM locked_invoice_payments AS payment
      JOIN locked_invoice AS invoice ON invoice.id = payment.invoice_id
      WHERE NOT EXISTS (
          SELECT 1 FROM locked_allocations AS allocation
          WHERE allocation.payment_id = payment.id
        )
        AND NOT (
          jsonb_array_length(${jsonbArrayOrEmpty(
            Prisma.sql`payment.metadata->'invoice_allocations'`,
          )}) > 0
        )
    ),
    locked_metadata_split_payments AS MATERIALIZED (
      SELECT payment.id
      FROM locked_invoice_payments AS payment
      JOIN locked_invoice AS invoice ON TRUE
      WHERE COALESCE(payment.metadata, '{}'::jsonb) ? 'invoice_allocations'
        AND (
          jsonb_typeof(payment.metadata->'invoice_allocations') <> 'array'
          OR EXISTS (
            SELECT 1
            FROM jsonb_array_elements(${jsonbArrayOrEmpty(
              Prisma.sql`payment.metadata->'invoice_allocations'`,
            )}) AS entry(value)
            WHERE entry.value->>'invoice_id' = invoice.id::text
          )
        )
    ),
    locked_credit_applications AS MATERIALIZED (
      SELECT application.id, application.credit_note_id,
             application.invoice_id, application.tenant_id,
             application.amount_applied
      FROM public.credit_note_applications AS application
      JOIN locked_invoice AS invoice ON invoice.id = application.invoice_id
      FOR UPDATE OF application
    ),
    locked_credit_notes AS MATERIALIZED (
      SELECT note.id, note.tenant_id, note.student_id, note.currency,
             note.amount, note.deleted_at
      FROM public.credit_notes AS note
      JOIN locked_credit_applications AS application
        ON application.credit_note_id = note.id
      FOR UPDATE OF note
    )
      SELECT (
      EXISTS (SELECT 1 FROM locked_invoice)
      AND NOT EXISTS (
        SELECT 1 FROM locked_allocations AS allocation
        WHERE allocation.tenant_id IS DISTINCT FROM ${dto.tenant_id}::uuid
          OR allocation.amount <= 0
          OR (
            allocation.payment_id = ${dto.payment_id}::uuid
            AND allocation.amount NOT IN (
              ${moneyText(targetExpectedNet)}::numeric,
              ${moneyText(
                allowLegacyGross ? targetOriginal : targetExpectedNet,
              )}::numeric
            )
          )
      )
      AND NOT EXISTS (
        SELECT 1 FROM locked_allocations AS allocation
        WHERE NOT EXISTS (
          SELECT 1 FROM locked_invoice_payments AS payment
          WHERE payment.id = allocation.payment_id
        )
      )
      AND NOT EXISTS (SELECT 1 FROM locked_metadata_split_payments)
      AND NOT EXISTS (
        SELECT 1 FROM locked_direct_payments AS payment
        WHERE payment.amount IS NULL
      )
      AND NOT EXISTS (
        SELECT 1 FROM locked_invoice_payments AS payment
        WHERE payment.id <> ${dto.payment_id}::uuid
          AND ${paymentRelationMismatchSql(
            Prisma.sql`payment.id`,
            dto.tenant_id,
          )}
      )
      AND NOT EXISTS (
        SELECT 1
        FROM locked_credit_applications AS application
        JOIN locked_invoice AS invoice ON TRUE
        LEFT JOIN locked_credit_notes AS note
          ON note.id = application.credit_note_id
        WHERE application.tenant_id IS DISTINCT FROM ${dto.tenant_id}::uuid
          OR application.invoice_id <> invoice.id
          OR application.amount_applied <= 0
          OR note.id IS NULL
          OR note.tenant_id IS DISTINCT FROM ${dto.tenant_id}::uuid
          OR note.student_id <> invoice.student_id
          OR note.currency IS DISTINCT FROM invoice.currency
          OR note.deleted_at IS NOT NULL
          OR note.amount <= 0
          OR application.amount_applied > note.amount
      )
      AND (SELECT amount_paid FROM locked_invoice) =
        (SELECT COALESCE(sum(
          CASE WHEN allocation.payment_id = ${dto.payment_id}::uuid
            THEN ${moneyText(targetExpectedNet)}::numeric
            ELSE allocation.amount END
        ), 0) FROM locked_allocations AS allocation) +
        (SELECT COALESCE(sum(
          CASE WHEN id = ${dto.payment_id}::uuid
            THEN ${moneyText(targetExpectedNet)}::numeric
            ELSE amount END
        ), 0) FROM locked_direct_payments) +
        (SELECT COALESCE(sum(amount_applied), 0)
         FROM locked_credit_applications)
    ) AS exact
  `);
  if (rows[0]?.exact !== true) {
    fail('Fee invoice allocation ownership was not exact');
  }
}

async function lockFeeNetAllocation(
  tx: Tx,
  dto: ApplyStripeFinancialEffectDto,
  invoiceId: string,
  expectedNet: bigint,
  original: bigint,
  allowLegacyGross: boolean,
): Promise<FeeAllocationRow | null> {
  await assertFeeInvoiceEffectsOwned(
    tx,
    dto,
    invoiceId,
    expectedNet,
    original,
    allowLegacyGross,
  );
  const rows = await tx.$queryRaw<FeeAllocationRow[]>(Prisma.sql`
    SELECT allocation.id, allocation.tenant_id, allocation.invoice_id,
      allocation.amount::numeric(15, 2)::text AS amount
    FROM public.payment_allocations AS allocation
    WHERE allocation.payment_id = ${dto.payment_id}::uuid
    ORDER BY allocation.id
    FOR UPDATE
  `);
  // Legacy/direct Stripe credits were represented solely by payment.invoice_id.
  // Ownership above substitutes the target's expected net into the complete
  // invoice equation. Keep that direct representation while net==original;
  // the first real reversal materializes one exact net allocation below.
  if (rows.length === 0) return null;
  if (expectedNet === 0n) {
    if (rows.length === 0) return null;
    if (
      rows.length !== 1 ||
      !allowLegacyGross ||
      rows[0].tenant_id !== dto.tenant_id ||
      rows[0].invoice_id !== invoiceId ||
      moneyCents(rows[0].amount, 'legacy Stripe fee allocation') !== original
    ) {
      fail('Terminal Stripe fee retained an allocation');
    }
    await writeFeeNetAllocation(tx, dto, invoiceId, rows[0], 0n);
    return null;
  }
  const actual = rows[0] && moneyCents(rows[0].amount, 'Stripe fee allocation');
  if (
    rows.length !== 1 ||
    rows[0].tenant_id !== dto.tenant_id ||
    rows[0].invoice_id !== invoiceId ||
    (actual !== expectedNet && !(allowLegacyGross && actual === original))
  ) {
    fail('Stripe fee net allocation was not exact');
  }
  if (actual !== expectedNet) {
    await writeFeeNetAllocation(tx, dto, invoiceId, rows[0], expectedNet);
    rows[0].amount = moneyText(expectedNet);
  }
  return rows[0];
}

async function writeFeeNetAllocation(
  tx: Tx,
  dto: ApplyStripeFinancialEffectDto,
  invoiceId: string,
  previous: FeeAllocationRow | null,
  nextNet: bigint,
): Promise<void> {
  if (nextNet === 0n) {
    if (!previous) return;
    const deleted = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      DELETE FROM public.payment_allocations AS allocation
      WHERE allocation.id = ${previous.id}::uuid
        AND allocation.payment_id = ${dto.payment_id}::uuid
        AND allocation.invoice_id = ${invoiceId}::uuid
        AND allocation.tenant_id = ${dto.tenant_id}::uuid
      RETURNING allocation.id
    `);
    oneWrite(deleted, 'Stripe fee allocation deletion was not durable');
    return;
  }
  const written = previous
    ? await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        UPDATE public.payment_allocations AS allocation
        SET amount = ${moneyText(nextNet)}::numeric(15, 2)
        WHERE allocation.id = ${previous.id}::uuid
          AND allocation.payment_id = ${dto.payment_id}::uuid
          AND allocation.invoice_id = ${invoiceId}::uuid
          AND allocation.tenant_id = ${dto.tenant_id}::uuid
        RETURNING allocation.id
      `)
    : await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        INSERT INTO public.payment_allocations (
          tenant_id, payment_id, invoice_id, amount
        ) VALUES (
          ${dto.tenant_id}::uuid, ${dto.payment_id}::uuid,
          ${invoiceId}::uuid, ${moneyText(nextNet)}::numeric(15, 2)
        )
        RETURNING id
      `);
  oneWrite(written, 'Stripe fee net allocation was not durable');
}

async function normalizeLegacyFeeState(
  tx: Tx,
  dto: ApplyStripeFinancialEffectDto,
  context: {
    invoiceId: string | null;
    sourceStatus: string;
    original: bigint;
    manualReversed: bigint;
    metadata: Record<string, unknown>;
  },
  refunded: bigint,
  disputed: bigint,
  providerStatus: string | null,
): Promise<FeeAllocationRow | null> {
  if (!context.invoiceId) {
    fail('Legacy Stripe fee state has no authoritative invoice');
  }
  const effective = effectiveReversal(
    context.original,
    context.manualReversed,
    refunded,
    disputed,
  );
  const net = context.original - effective;
  const allocation = await lockFeeNetAllocation(
    tx,
    dto,
    context.invoiceId,
    net,
    context.original,
    true,
  );
  const metadata = JSON.stringify({
    stripe_event_id: dto.event_id,
    stripe_financial_version: 'v1',
    stripe_original_amount: moneyText(context.original),
    refunded_amount: moneyText(refunded),
    stripe_disputed_amount: moneyText(disputed),
    stripe_financial_state: stripeFinancialState(
      context.original,
      context.manualReversed,
      refunded,
      disputed,
    ),
    stripe_provider_status: providerStatus,
  });
  const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    UPDATE public.payments AS payment
    SET status = ${stripeFeePaymentStatus(
      context.original,
      context.manualReversed,
      refunded,
      disputed,
    )},
        metadata = COALESCE(payment.metadata, '{}'::jsonb) || ${metadata}::jsonb,
        updated_at = CURRENT_TIMESTAMP
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.status = ${context.sourceStatus}
      AND payment.payment_method = 'stripe'
      AND payment.amount = ${moneyText(context.original)}::numeric
      AND payment.deleted_at IS NULL
    RETURNING payment.id
  `);
  oneWrite(rows, 'Legacy Stripe fee normalization was not durable');
  Object.assign(context.metadata, JSON.parse(metadata));
  context.sourceStatus = stripeFeePaymentStatus(
    context.original,
    context.manualReversed,
    refunded,
    disputed,
  );
  return allocation;
}

/** Reserve the exact unpaid subscription balance before any Stripe side effect. */
export async function reserveStripeSubscriptionInTransaction(
  tx: Tx,
  dto: ReserveStripeSubscriptionDto,
) {
  const invoices = await tx.$queryRaw<ReservationInvoice[]>(Prisma.sql`
    WITH writer_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(
        hashtextextended('brightpath:finance:' || ${dto.tenant_id}::text, 0)
      ) AS locked
    )
    SELECT invoice.total_amount::numeric(10, 2)::text AS total_amount,
      invoice.currency, invoice.status
    FROM public.subscription_invoices AS invoice
    CROSS JOIN writer_lock
    WHERE invoice.id = ${dto.invoice_id}::uuid
      AND invoice.tenant_id = ${dto.tenant_id}::uuid
    FOR UPDATE
  `);
  const invoice = invoices[0];
  if (!invoice) return { outcome: 'not_found' as const };
  const repairablePaid = isProviderRepairablePaidStatus(invoice.status);
  if (!isProviderPayableInvoiceStatus(invoice.status) && !repairablePaid) {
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
  if (repairablePaid) {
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
  assertPlatformStripeSubscriptionProvenance(dto);
  const candidates = await tx.$queryRaw<ReconcileCandidate[]>(Prisma.sql`
    WITH writer_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(
        hashtextextended('brightpath:finance:' || ${dto.tenant_id}::text, 0)
      ) AS locked
    )
    SELECT payment.id, payment.invoice_id, payment.status
    FROM public.subscription_payments AS payment
    CROSS JOIN writer_lock
    WHERE payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.payment_reference = ${dto.payment_reference}
      AND payment.payment_method = 'card'
    ORDER BY payment.id
  `);
  if (candidates.length === 0) return { applied: false };
  if (candidates.length !== 1)
    fail('Stripe subscription reference is not unique');
  const candidate = candidates[0];

  const locked = await tx.$queryRaw<LockedSubscriptionPayment[]>(Prisma.sql`
    SELECT payment.currency,
      payment.amount::numeric(10, 2)::text AS amount
    FROM public.subscription_payments AS payment
    WHERE payment.id = ${candidate.id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.invoice_id IS NOT DISTINCT FROM ${candidate.invoice_id}::uuid
      AND payment.payment_reference = ${dto.payment_reference}
      AND payment.payment_method = 'card'
      AND payment.status = ${candidate.status}
    FOR UPDATE
  `);
  if (!locked[0]) return { applied: false };
  const invoices = candidate.invoice_id
    ? await tx.$queryRaw<SubscriptionInvoice[]>(Prisma.sql`
        SELECT invoice.total_amount::numeric(10, 2)::text AS total_amount,
          invoice.currency, invoice.status, invoice.line_items
        FROM public.subscription_invoices AS invoice
        WHERE invoice.id = ${candidate.invoice_id}::uuid
          AND invoice.tenant_id = ${dto.tenant_id}::uuid
        FOR UPDATE
      `)
    : [];
  const invoice = invoices[0];
  const providerAmount = moneyCents(
    dto.provider_amount,
    'Stripe provider subscription amount',
  );
  const providerCurrency = currency(dto.provider_currency);
  const localAmount = optionalMoneyCents(locked[0].amount);
  const localCurrency = optionalCurrency(locked[0].currency);
  const invoiceCurrency = invoice ? optionalCurrency(invoice.currency) : null;
  const providerTruthMismatch =
    localAmount !== providerAmount ||
    localCurrency !== providerCurrency ||
    (invoiceCurrency !== null && invoiceCurrency !== providerCurrency);

  if (candidate.status === 'refund_required') {
    if (
      dto.status !== StripeSubscriptionTargetStatus.COMPLETED ||
      providerTruthMismatch
    ) {
      fail('Stripe refund-required replay contradicted provider truth');
    }
    const coverage = candidate.invoice_id
      ? await tx.$queryRaw<Array<{ amount: string }>>(Prisma.sql`
          SELECT COALESCE(sum(payment.amount), 0)::numeric(10, 2)::text AS amount
          FROM public.subscription_payments AS payment
          WHERE payment.invoice_id = ${candidate.invoice_id}::uuid
            AND payment.tenant_id = ${dto.tenant_id}::uuid
            AND payment.status = 'completed'
        `)
      : [{ amount: '0.00' }];
    return {
      applied: true,
      payment_status: 'refund_required',
      invoice_status: invoice?.status ?? null,
      completed_coverage: coverage[0]?.amount ?? '0.00',
      plan_activated: false,
    };
  }
  if (candidate.status === 'completed') {
    if (
      dto.status !== StripeSubscriptionTargetStatus.COMPLETED ||
      providerTruthMismatch ||
      !candidate.invoice_id ||
      !invoice ||
      invoiceCurrency === null
    ) {
      fail('Stripe completed replay contradicted provider truth');
    }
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
    const coverageRows = await tx.$queryRaw<Array<{ amount: string }>>(
      Prisma.sql`
        SELECT COALESCE(sum(payment.amount), 0)::numeric(10, 2)::text AS amount
        FROM public.subscription_payments AS payment
        WHERE payment.invoice_id = ${candidate.invoice_id}::uuid
          AND payment.tenant_id = ${dto.tenant_id}::uuid
          AND payment.status = 'completed'
          AND upper(COALESCE(payment.currency, 'USD')) = ${invoiceCurrency}
      `,
    );
    const coverage = moneyCents(
      coverageRows[0]?.amount,
      'completed subscription replay coverage',
    );
    const total = moneyCents(
      invoice.total_amount,
      'subscription invoice total',
    );
    const invoiceStatus = coverage === total ? 'paid' : 'partial';
    if (
      coverage <= 0n ||
      coverage > total ||
      invoice.status !== invoiceStatus
    ) {
      fail('Stripe completed replay invoice coverage was contradictory');
    }
    return {
      applied: true,
      payment_status: 'completed',
      invoice_status: invoiceStatus,
      completed_coverage: moneyText(coverage),
      plan_activated: false,
    };
  }
  const sourceStatus: string = dto.from_status;
  if (candidate.status !== sourceStatus) return { applied: false };

  if (
    dto.status === StripeSubscriptionTargetStatus.COMPLETED &&
    (!candidate.invoice_id || !invoice || providerTruthMismatch)
  ) {
    const quarantined = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE public.subscription_payments AS payment
      SET status = 'refund_required',
          amount = ${dto.provider_amount}::numeric(10, 2),
          currency = ${providerCurrency},
          processed_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
      WHERE payment.id = ${candidate.id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
        AND payment.invoice_id IS NOT DISTINCT FROM ${candidate.invoice_id}::uuid
        AND payment.payment_reference = ${dto.payment_reference}
        AND payment.status = ${dto.from_status}
      RETURNING payment.id
    `);
    return {
      applied: quarantined.length === 1,
      payment_status: 'refund_required',
      invoice_status: invoice?.status ?? null,
      completed_coverage: '0.00',
      plan_activated: false,
    };
  }
  if (!candidate.invoice_id) {
    if (providerTruthMismatch) {
      fail('Stripe provider amount or currency does not match the payment');
    }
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
  if (!invoice) fail('linked Stripe subscription invoice was not found');
  if (providerTruthMismatch) {
    fail('Stripe provider amount or currency does not match the payment');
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
  const incoming = moneyCents(
    locked[0].amount,
    'Stripe subscription payment amount',
  );
  const repairablePaid =
    isProviderRepairablePaidStatus(invoice.status) && before < total;
  if (
    (!isProviderPayableInvoiceStatus(invoice.status) && !repairablePaid) ||
    before >= total ||
    incoming > total - before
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
      plan_activated: false,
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
  manualReversed: bigint;
  current: bigint;
  pristine: boolean;
}> {
  if (dto.payment_domain === StripeFinancialPaymentDomain.FEE) {
    const rows = await tx.$queryRaw<FeeContext[]>(Prisma.sql`
      WITH writer_lock AS MATERIALIZED (
        SELECT pg_advisory_xact_lock(
          hashtextextended('brightpath:finance:' || ${dto.tenant_id}::text, 0)
        ) AS locked
      )
      SELECT payment.invoice_id, payment.status,
        payment.amount::numeric(15, 2)::text AS amount, payment.currency,
        payment.metadata, payment.payment_method
      FROM public.payments AS payment
      CROSS JOIN writer_lock
      WHERE payment.id = ${dto.payment_id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
      FOR UPDATE
    `);
    const row = rows[0];
    if (!row) return fail('Stripe fee payment was not found');
    const metadata = isRecord(row.metadata) ? row.metadata : {};
    if (
      row.payment_method !== 'stripe' ||
      dto.provider_source !== StripeProviderSource.TENANT ||
      typeof metadata.stripe_livemode !== 'boolean' ||
      metadata.stripe_livemode !== dto.provider_livemode
    ) {
      return fail('Stripe fee payment provenance was not exact');
    }
    if (!['completed', 'refunded', 'disputed'].includes(row.status)) {
      return fail('Stripe fee payment is not financially settled');
    }
    const original = moneyCents(row.amount, 'Stripe fee payment amount');
    const providerCurrency = exactProviderCurrency(dto.provider_currency);
    if (optionalCurrency(row.currency) !== providerCurrency) {
      return fail('Stripe provider currency does not match the fee payment');
    }
    if (
      moneyCents(dto.original_amount, 'Stripe original amount') !== original
    ) {
      return fail('Stripe original amount does not match the fee payment');
    }
    const manualReversed = exactManualRefundCents(metadata, original);
    if (manualReversed === null) {
      return fail('Stripe fee manual-refund state was not exact');
    }
    const stripeKeys = [
      'refunded_amount',
      'stripe_disputed_amount',
      'stripe_financial_state',
      'stripe_financial_version',
      'stripe_original_amount',
    ];
    return {
      invoiceId: row.invoice_id,
      sourceStatus: row.status,
      original,
      paymentCurrency: row.currency,
      metadata,
      manualReversed,
      current: original,
      pristine:
        row.status === 'completed' &&
        !stripeKeys.some((key) =>
          Object.prototype.hasOwnProperty.call(metadata, key),
        ),
    };
  }

  const rows = await tx.$queryRaw<SubscriptionContext[]>(Prisma.sql`
    WITH writer_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(
        hashtextextended('brightpath:finance:' || ${dto.tenant_id}::text, 0)
      ) AS locked
    )
    SELECT payment.invoice_id, payment.status,
      payment.amount::numeric(10, 2)::text AS amount, payment.currency,
      payment.payment_method
    FROM public.subscription_payments AS payment
    CROSS JOIN writer_lock
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
    FOR UPDATE
  `);
  const row = rows[0];
  if (!row) return fail('Stripe subscription payment was not found');
  if (
    row.payment_method !== 'card' ||
    dto.provider_source !== StripeProviderSource.PLATFORM
  ) {
    return fail('Stripe subscription payment provenance was not exact');
  }
  assertPlatformStripeSubscriptionProvenance({
    provider_source: 'platform',
    provider_livemode: dto.provider_livemode,
  } as ReconcileStripeSubscriptionDto);
  if (
    !['completed', 'refunded', 'refund_required', 'disputed'].includes(
      row.status,
    )
  ) {
    return fail('Stripe subscription payment is not financially settled');
  }
  const original = moneyCents(dto.original_amount, 'Stripe original amount');
  const current = moneyCents(row.amount, 'Stripe subscription payment amount');
  const providerCurrency = exactProviderCurrency(dto.provider_currency);
  if (optionalCurrency(row.currency) !== providerCurrency) {
    return fail(
      'Stripe provider currency does not match the subscription payment',
    );
  }
  if (current > original) {
    return fail('subscription payment exceeds its Stripe capture');
  }
  return {
    invoiceId: row.invoice_id,
    sourceStatus: row.status,
    original,
    paymentCurrency: row.currency,
    metadata: {},
    manualReversed: 0n,
    current,
    pristine: row.status === 'completed' && current === original,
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
    SELECT log.id, log.tenant_id, log.event_id, log.provider, log.event_type,
      log.status, log.error_message, log.payload
    FROM public.webhook_logs AS log
    WHERE log.event_id LIKE ${`${effectPrefix(dto)}%`}
    ORDER BY log.event_id
    FOR UPDATE
  `);
  const currentEffects = stored.map((row) => parseEffect(row, dto));
  const legacyEffects = await readLegacyEffects(tx, dto, context.original);
  for (const legacy of legacyEffects) {
    if (
      !currentEffects.some(
        (effect) =>
          effect.kind === legacy.kind && effect.effectId === legacy.effectId,
      )
    ) {
      await persistEffect(tx, dto, legacy);
    }
  }
  const effects = mergeLegacyEffects(currentEffects, legacyEffects);
  for (const effect of effects) {
    if (effect.original !== context.original) {
      fail('Stripe effect original amount changed between deliveries');
    }
  }

  let aggregate = uniqueEffect(effects, 'refund_aggregate', 'charge_refunds');
  if (!aggregate) {
    if (!context.pristine || legacyEffects.length > 0) {
      fail('Stripe predecessor effect cohort has no refund aggregate');
    }
    aggregate = {
      eventKey: effectKey(dto, 'refund_aggregate', 'charge_refunds'),
      kind: 'refund_aggregate',
      effectId: 'charge_refunds',
      active: 0n,
      state: 'none',
      providerStatus: 'capture_seed',
      failureReason: null,
      lastEventId: dto.event_id,
      original: context.original,
    };
    await persistEffect(tx, dto, aggregate);
    effects.push(aggregate);
  }

  const previousRefunded = aggregate.active;
  const previousDisputed = sumEffects(effects, 'dispute');
  if (
    previousRefunded > context.original ||
    previousDisputed > context.original ||
    context.manualReversed + previousRefunded + previousDisputed >
      context.original
  ) {
    fail('Stripe predecessor effect cohort exceeds the captured payment');
  }
  const previousEffective = effectiveReversal(
    context.original,
    context.manualReversed,
    previousRefunded,
    previousDisputed,
  );
  let previousFeeAllocation: FeeAllocationRow | null = null;
  let feeRelationPoisoned = false;
  if (
    dto.payment_domain === StripeFinancialPaymentDomain.FEE &&
    context.metadata.stripe_financial_version !== 'v1' &&
    !context.pristine
  ) {
    previousFeeAllocation = await normalizeLegacyFeeState(
      tx,
      dto,
      context,
      previousRefunded,
      previousDisputed,
      dto.provider_status ?? null,
    );
  }
  if (dto.payment_domain === StripeFinancialPaymentDomain.SUBSCRIPTION) {
    const expectedCurrent = context.original - previousEffective;
    if (context.current !== expectedCurrent) {
      fail('Stripe predecessor effects contradict subscription money');
    }
  } else {
    try {
      await lockAndAssertPaymentRelations(tx, {
        tenantId: dto.tenant_id,
        paymentId: dto.payment_id,
        context: 'Stripe fee financial effect',
      });
    } catch (error) {
      if (
        !(error instanceof FinanceRelationIntegrityException) &&
        !(error instanceof NotFoundException)
      ) {
        throw error;
      }
      feeRelationPoisoned = true;
    }
  }
  if (
    dto.payment_domain === StripeFinancialPaymentDomain.FEE &&
    !feeRelationPoisoned &&
    previousFeeAllocation === null
  ) {
    if (!context.invoiceId) {
      feeRelationPoisoned = true;
    } else {
      previousFeeAllocation = await lockFeeNetAllocation(
        tx,
        dto,
        context.invoiceId,
        context.original - previousEffective,
        context.original,
        context.metadata.stripe_financial_version !== 'v1',
      );
    }
  }

  if (typeof dto.refunded_amount === 'string') {
    const refunded = moneyCents(dto.refunded_amount, 'Stripe refunded amount');
    if (refunded > context.original) {
      fail('Stripe refunded amount exceeds the payment');
    }
    if (
      context.manualReversed + refunded + previousDisputed >
      context.original
    ) {
      fail('Stripe refund and reversal cohort exceeds the payment');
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
  if (
    disputed > context.original ||
    context.manualReversed + refunded + disputed > context.original
  ) {
    fail('Stripe dispute and reversal cohort exceeds the captured payment');
  }
  const effective = effectiveReversal(
    context.original,
    context.manualReversed,
    refunded,
    disputed,
  );
  const delta = effective - previousEffective;
  const paymentAmount = context.original - effective;
  const financialState = stripeFinancialState(
    context.original,
    context.manualReversed,
    refunded,
    disputed,
  );

  let paymentStatus: string;
  let invoiceStatus: string | null = null;
  let invoiceAmountPaid: bigint | null = null;
  if (dto.payment_domain === StripeFinancialPaymentDomain.FEE) {
    paymentStatus = stripeFeePaymentStatus(
      context.original,
      context.manualReversed,
      refunded,
      disputed,
    );
    if (feeRelationPoisoned) {
      await reverseCapturedFeeAllocations(tx, {
        tenantId: dto.tenant_id,
        paymentId: dto.payment_id,
      });
    }
    if (context.invoiceId && !feeRelationPoisoned) {
      const invoiceRows = await tx.$queryRaw<
        Array<{
          amount_paid: string;
          total_amount: string;
          currency: string | null;
          status: string;
        }>
      >(Prisma.sql`
        SELECT COALESCE(invoice.amount_paid, 0)::numeric(15, 2)::text AS amount_paid,
          invoice.total_amount::numeric(15, 2)::text AS total_amount,
          invoice.currency, invoice.status
        FROM public.invoices AS invoice
        WHERE invoice.id = ${context.invoiceId}::uuid
          AND invoice.tenant_id = ${dto.tenant_id}::uuid
        FOR UPDATE
      `);
      const invoice = invoiceRows[0];
      if (!invoice) fail('linked Stripe fee invoice was not found');
      if (optionalCurrency(invoice.currency) !== dto.provider_currency) {
        fail('Stripe provider currency does not match the fee invoice');
      }
      invoiceAmountPaid =
        moneyCents(invoice.amount_paid, 'fee invoice paid amount') - delta;
      const invoiceTotal = moneyCents(
        invoice.total_amount,
        'fee invoice total',
      );
      if (invoiceAmountPaid < 0n || invoiceAmountPaid > invoiceTotal) {
        fail('Stripe effect exceeded exact fee invoice headroom');
      }
      invoiceStatus = invoice.status;
      if (delta !== 0n) {
        const updated = await tx.$queryRaw<
          Array<{ id: string; status: string }>
        >(Prisma.sql`
          WITH tenant_clock AS MATERIALIZED (
            SELECT (
              CURRENT_TIMESTAMP AT TIME ZONE COALESCE(
                (SELECT name FROM pg_timezone_names
                 WHERE name = tenant.timezone),
                'UTC'
              )
            )::date AS local_date
            FROM public.tenants AS tenant
            WHERE tenant.id = ${dto.tenant_id}::uuid
          )
          UPDATE public.invoices AS invoice
          SET amount_paid = ${moneyText(invoiceAmountPaid)}::numeric(15, 2),
              balance = invoice.total_amount -
                ${moneyText(invoiceAmountPaid)}::numeric(15, 2),
              status = CASE
                WHEN ${moneyText(invoiceAmountPaid)}::numeric >=
                  invoice.total_amount THEN 'paid'
                WHEN ${moneyText(invoiceAmountPaid)}::numeric > 0 THEN 'partial'
                WHEN invoice.due_date < clock.local_date THEN 'overdue'
                ELSE 'pending'
              END,
              updated_at = CURRENT_TIMESTAMP
          FROM tenant_clock AS clock
          WHERE invoice.id = ${context.invoiceId}::uuid
            AND invoice.tenant_id = ${dto.tenant_id}::uuid
            AND COALESCE(invoice.amount_paid, 0) = ${invoice.amount_paid}::numeric
          RETURNING invoice.id, invoice.status
        `);
        oneWrite(updated, 'Stripe fee invoice reversal was not durable');
        invoiceStatus = updated[0].status;
        await writeFeeNetAllocation(
          tx,
          dto,
          context.invoiceId,
          previousFeeAllocation,
          paymentAmount,
        );
      }
    }
    const metadata = JSON.stringify({
      stripe_event_id: dto.event_id,
      stripe_financial_version: 'v1',
      stripe_original_amount: moneyText(context.original),
      refunded_amount: moneyText(refunded),
      stripe_disputed_amount: moneyText(disputed),
      stripe_financial_state: financialState,
      stripe_provider_status: effectiveProviderStatus,
      ...(feeRelationPoisoned
        ? {
            needs_review: true,
            provider_confirmed: true,
            quarantine_kind: 'captured_cash',
            review_reason: 'relation_integrity_failure',
            original_invoice_id: context.invoiceId,
          }
        : {}),
    });
    const updated = await tx.$queryRaw<Array<{ id: string }>>(
      feeRelationPoisoned
        ? Prisma.sql`
          UPDATE public.payments AS payment
          SET status = ${paymentStatus}, invoice_id = NULL,
              metadata = COALESCE(payment.metadata, '{}'::jsonb) ||
                ${metadata}::jsonb || jsonb_build_object(
                  'quarantined_at', COALESCE(
                    payment.metadata->'quarantined_at',
                    to_jsonb(CURRENT_TIMESTAMP)
                  )
                ),
              updated_at = CURRENT_TIMESTAMP
          WHERE payment.id = ${dto.payment_id}::uuid
            AND payment.tenant_id = ${dto.tenant_id}::uuid
            AND payment.deleted_at IS NULL
          RETURNING payment.id
        `
        : Prisma.sql`
          UPDATE public.payments AS payment
          SET status = ${paymentStatus},
              metadata = COALESCE(payment.metadata, '{}'::jsonb) ||
                ${metadata}::jsonb,
              updated_at = CURRENT_TIMESTAMP
          WHERE payment.id = ${dto.payment_id}::uuid
            AND payment.tenant_id = ${dto.tenant_id}::uuid
            AND payment.deleted_at IS NULL
          RETURNING payment.id
        `,
    );
    oneWrite(updated, 'Stripe fee payment reversal was not durable');
  } else {
    paymentStatus =
      context.manualReversed + refunded >= context.original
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
    outcome: feeRelationPoisoned
      ? ('quarantined' as const)
      : delta === 0n
        ? ('unchanged' as const)
        : ('applied' as const),
    payment_status: paymentStatus,
    invoice_status: invoiceStatus,
    original_amount: moneyText(context.original),
    manual_refunded_amount: moneyText(context.manualReversed),
    refunded_amount: moneyText(refunded),
    disputed_amount: moneyText(disputed),
    effective_reversal: moneyText(effective),
    payment_amount: moneyText(paymentAmount),
    invoice_amount_paid:
      invoiceAmountPaid === null ? null : moneyText(invoiceAmountPaid),
  };
}
