import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { minorUnitsFromMoney } from './exact-decimal.helper';

const STRIPE_EFFECT_LEDGER_MIGRATION =
  '20260814120000_atomic_stripe_financial_lifecycle.sql';

type Tx = Pick<Prisma.TransactionClient, '$queryRaw'>;

type EffectRow = {
  effect_type: string;
  effect_id: string;
  active_amount: string;
  state: string;
};

export type StripeReversalHeadroom = {
  manualMinor: bigint;
  providerRefundedMinor: bigint;
  activeDisputedMinor: bigint;
};

function metadataRecord(metadata: unknown): Record<string, unknown> {
  if (metadata == null) return {};
  if (typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw new BadRequestException('Stripe financial history is not canonical');
  }
  return metadata as Record<string, unknown>;
}

function optionalMoney(record: Record<string, unknown>, key: string): bigint {
  if (!Object.prototype.hasOwnProperty.call(record, key)) return 0n;
  const value = minorUnitsFromMoney(record[key]);
  if (value === null || value < 0n) {
    throw new BadRequestException('Stripe financial history is not canonical');
  }
  return value;
}

function metadataState(metadata: unknown): StripeReversalHeadroom {
  const record = metadataRecord(metadata);
  const manualKeys = [
    'manual_refund_version',
    'manual_refund_representation',
    'manual_refunded_amount',
    'manual_refund_allocations',
  ];
  const hasManual = manualKeys.some((key) =>
    Object.prototype.hasOwnProperty.call(record, key),
  );
  if (
    hasManual &&
    (record.manual_refund_version !== 'v1' ||
      !Object.prototype.hasOwnProperty.call(record, 'manual_refunded_amount'))
  ) {
    throw new BadRequestException('Stripe financial history is not canonical');
  }
  return {
    manualMinor: hasManual
      ? optionalMoney(record, 'manual_refunded_amount')
      : 0n,
    providerRefundedMinor: optionalMoney(record, 'refunded_amount'),
    activeDisputedMinor: optionalMoney(record, 'stripe_disputed_amount'),
  };
}

function parseDurableEffects(rows: EffectRow[]): {
  present: boolean;
  providerRefundedMinor: bigint;
  activeDisputedMinor: bigint;
} {
  const identities = new Set<string>();
  let refundAggregate: bigint | null = null;
  let disputed = 0n;
  for (const row of rows) {
    const identity = `${row.effect_type}:${row.effect_id}`;
    const amount = minorUnitsFromMoney(row.active_amount);
    if (
      identities.has(identity) ||
      amount === null ||
      amount < 0n ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(row.effect_id)
    ) {
      throw new BadRequestException(
        'Stripe financial history is not canonical',
      );
    }
    identities.add(identity);
    if (row.effect_type === 'refund_aggregate') {
      if (
        row.effect_id !== 'charge_refunds' ||
        refundAggregate !== null ||
        !['none', 'active'].includes(row.state) ||
        (row.state === 'none' && amount !== 0n) ||
        (row.state === 'active' && amount <= 0n)
      ) {
        throw new BadRequestException(
          'Stripe financial history is not canonical',
        );
      }
      refundAggregate = amount;
    } else if (row.effect_type === 'dispute') {
      if (
        !['withdrawn', 'reinstated'].includes(row.state) ||
        (row.state === 'withdrawn' && amount <= 0n) ||
        (row.state === 'reinstated' && amount !== 0n)
      ) {
        throw new BadRequestException(
          'Stripe financial history is not canonical',
        );
      }
      disputed += amount;
    } else if (
      row.effect_type !== 'refund_failure' ||
      row.state !== 'failed' ||
      amount !== 0n
    ) {
      throw new BadRequestException(
        'Stripe financial history is not canonical',
      );
    }
  }
  return {
    present: rows.length > 0,
    providerRefundedMinor: refundAggregate ?? 0n,
    activeDisputedMinor: disputed,
  };
}

/**
 * Read every reversal constituent under the caller's locked payment snapshot.
 * Durable provider effects win when present; malformed metadata or ledger rows
 * fail closed instead of reopening authenticated capture headroom.
 */
export async function readStripeReversalHeadroom(
  tx: Tx,
  args: { tenantId: string; paymentId: string; metadata: unknown },
): Promise<StripeReversalHeadroom> {
  const metadata = metadataState(args.metadata);
  const rows = await requireAppliedSchema(
    'Stripe reversal headroom',
    STRIPE_EFFECT_LEDGER_MIGRATION,
    () =>
      tx.$queryRaw<EffectRow[]>(Prisma.sql`
      SELECT effect.effect_type, effect.effect_id,
        effect.active_amount::numeric(15, 2)::text AS active_amount,
        effect.state
      FROM public.stripe_financial_effects AS effect
      WHERE effect.tenant_id = ${args.tenantId}::uuid
        AND effect.payment_domain = 'fee'
        AND effect.payment_id = ${args.paymentId}::uuid
      ORDER BY effect.effect_type, effect.effect_id
      FOR UPDATE
    `),
  );
  const durable = parseDurableEffects(rows);
  return {
    manualMinor: metadata.manualMinor,
    providerRefundedMinor: durable.present
      ? durable.providerRefundedMinor
      : metadata.providerRefundedMinor,
    activeDisputedMinor: durable.present
      ? durable.activeDisputedMinor
      : metadata.activeDisputedMinor,
  };
}
