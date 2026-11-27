import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

declare const positiveMinorUnitsBrand: unique symbol;
type PositiveMinorUnits = number & {
  readonly [positiveMinorUnitsBrand]: 'positive-minor-units';
};

type CheckoutItem = {
  checkout_kind: 'plan_upgrade_v1';
  target_plan_id: string;
  billing_cycle: 'monthly' | 'yearly';
  quoted_amount_cents: PositiveMinorUnits;
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MONEY = /^(?:0|[1-9]\d*)\.\d{2}$/;

function invoiceCents(value: string): bigint {
  if (!MONEY.test(value)) {
    throw new ConflictException('Paid plan checkout amount is malformed');
  }
  return BigInt(value.replace('.', ''));
}

function positiveMinorUnits(value: unknown): PositiveMinorUnits | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
    ? (value as PositiveMinorUnits)
    : null;
}

function checkoutItem(lineItems: unknown): CheckoutItem | null {
  if (!Array.isArray(lineItems)) return null;
  const tagged = lineItems.filter(
    (item) =>
      item !== null &&
      typeof item === 'object' &&
      (item as Record<string, unknown>).checkout_kind === 'plan_upgrade_v1',
  );
  if (tagged.length === 0) return null;
  if (tagged.length !== 1) {
    throw new ConflictException('Paid plan checkout identity is ambiguous');
  }
  const item = tagged[0] as Record<string, unknown>;
  const quotedAmount = positiveMinorUnits(item.quoted_amount_cents);
  if (
    typeof item.target_plan_id !== 'string' ||
    !UUID.test(item.target_plan_id) ||
    (item.billing_cycle !== 'monthly' && item.billing_cycle !== 'yearly') ||
    quotedAmount === null
  ) {
    throw new ConflictException('Paid plan checkout identity is malformed');
  }
  return {
    checkout_kind: 'plan_upgrade_v1',
    target_plan_id: item.target_plan_id,
    billing_cycle: item.billing_cycle,
    quoted_amount_cents: quotedAmount,
  };
}

/** Activate only a target durably bound to a fully covered checkout invoice. */
export async function activatePaidPlanCheckoutInTransaction(
  tx: Tx,
  tenantId: string,
  invoiceTotal: string,
  lineItems: unknown,
): Promise<boolean> {
  const item = checkoutItem(lineItems);
  if (!item) return false;
  if (invoiceCents(invoiceTotal) !== BigInt(item.quoted_amount_cents)) {
    throw new ConflictException(
      'Paid plan checkout quote does not match invoice',
    );
  }
  const plans = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id FROM public.plan_catalog
    WHERE id = ${item.target_plan_id}::uuid
    FOR SHARE
  `);
  if (plans.length !== 1) {
    throw new ConflictException('Paid plan checkout target no longer exists');
  }
  const periodEnd =
    item.billing_cycle === 'yearly'
      ? Prisma.sql`CURRENT_TIMESTAMP + INTERVAL '1 year'`
      : Prisma.sql`CURRENT_TIMESTAMP + INTERVAL '1 month'`;
  const activated = await tx.$queryRaw<Array<{ tenant_id: string }>>(
    Prisma.sql`
      INSERT INTO public.tenant_subscription (
        tenant_id, plan_id, status, current_period_start, current_period_end,
        cancel_at_period_end, cancelled_at, updated_at
      ) VALUES (
        ${tenantId}::uuid, ${item.target_plan_id}::uuid, 'active',
        CURRENT_TIMESTAMP, ${periodEnd}, false, NULL, CURRENT_TIMESTAMP
      )
      ON CONFLICT (tenant_id) DO UPDATE SET
        plan_id = EXCLUDED.plan_id,
        status = 'active',
        current_period_start = EXCLUDED.current_period_start,
        current_period_end = EXCLUDED.current_period_end,
        cancel_at_period_end = false,
        cancelled_at = NULL,
        updated_at = CURRENT_TIMESTAMP
      RETURNING tenant_id
    `,
  );
  if (activated.length !== 1) {
    throw new ConflictException('Paid plan activation was not durable');
  }
  return true;
}
