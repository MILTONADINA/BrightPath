import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  lockAndAssertPaymentPlanRelations,
  type LockedPaymentPlan,
} from './finance-exact-payment-plan-guard.helper';

type Tx = Prisma.TransactionClient;

export type LinkedInstallment = {
  id: string;
  payment_plan_id: string;
  amount: Prisma.Decimal.Value;
  paid_amount: Prisma.Decimal.Value;
  status: string;
  paid_date: Date | null;
  payment_id: string | null;
};

export type LockedLinkedInstallment = {
  installment: LinkedInstallment;
  plan: LockedPaymentPlan;
};

export const INSTALLMENT_REVERSAL_METADATA_KEY = 'payment_installment_reversal';

type InstallmentReversalMarker = {
  installment_id: string;
  plan_id: string;
  amount: string;
  currency: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/** A failed correction keeps the exact installment identity for later restore. */
export function readInstallmentReversalMarker(
  metadata: unknown,
): InstallmentReversalMarker | null {
  if (!isRecord(metadata)) return null;
  const value = metadata[INSTALLMENT_REVERSAL_METADATA_KEY];
  if (!isRecord(value)) return null;
  if (
    typeof value.installment_id !== 'string' ||
    typeof value.plan_id !== 'string' ||
    typeof value.amount !== 'string' ||
    typeof value.currency !== 'string'
  ) {
    return null;
  }
  return {
    installment_id: value.installment_id,
    plan_id: value.plan_id,
    amount: value.amount,
    currency: value.currency,
  };
}

export function hasInstallmentReversalMarker(metadata: unknown): boolean {
  return (
    isRecord(metadata) &&
    Object.prototype.hasOwnProperty.call(
      metadata,
      INSTALLMENT_REVERSAL_METADATA_KEY,
    )
  );
}

export function addInstallmentReversalMarker(
  metadata: unknown,
  linked: LockedLinkedInstallment,
): Record<string, unknown> {
  const base = isRecord(metadata) ? { ...metadata } : {};
  base[INSTALLMENT_REVERSAL_METADATA_KEY] = {
    installment_id: linked.installment.id,
    plan_id: linked.plan.id,
    amount: exact(linked.installment.amount).toFixed(2),
    currency: linked.plan.currency,
  } satisfies InstallmentReversalMarker;
  return base;
}

export function removeInstallmentReversalMarker(
  metadata: unknown,
): Record<string, unknown> | undefined {
  if (!isRecord(metadata)) return undefined;
  const base = { ...metadata };
  delete base[INSTALLMENT_REVERSAL_METADATA_KEY];
  return base;
}

/** Find the exact plan installment represented by a payment row. */
export async function lockLinkedInstallment(
  tx: Tx,
  tenantId: string,
  paymentId: string,
  actorScope?: ActorOrganizationScope,
  metadata?: unknown,
): Promise<LockedLinkedInstallment | null> {
  const delegate = (
    tx as unknown as {
      payment_installments?: {
        findFirst?: (args: unknown) => Promise<unknown>;
      };
    }
  ).payment_installments;
  if (typeof delegate?.findFirst !== 'function') return null;
  const marker = readInstallmentReversalMarker(metadata);
  const identity = marker?.installment_id ?? paymentId;
  const installment = (await delegate.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: marker
        ? [{ id: identity }]
        : [{ payment_id: paymentId }, { id: paymentId }],
    },
    select: {
      id: true,
      payment_plan_id: true,
      amount: true,
      paid_amount: true,
      status: true,
      paid_date: true,
      payment_id: true,
    },
  })) as LinkedInstallment | null;
  if (!installment) return null;
  const plan = await lockAndAssertPaymentPlanRelations(tx, {
    tenantId,
    planId: installment.payment_plan_id,
    context: 'Payment installment correction',
    actorScope,
  });
  let markerAmountMatches = false;
  try {
    markerAmountMatches = marker
      ? exact(installment.amount).equals(marker.amount)
      : true;
  } catch {
    markerAmountMatches = false;
  }
  if (
    marker &&
    (!markerAmountMatches ||
      installment.id !== marker.installment_id ||
      installment.payment_plan_id !== marker.plan_id ||
      marker.currency.trim().toUpperCase() !==
        plan.currency.trim().toUpperCase())
  ) {
    throw new ConflictException(
      'Payment installment reversal marker no longer matches its constituent',
    );
  }
  return { installment, plan };
}

function exact(value: Prisma.Decimal.Value): Prisma.Decimal {
  return new Prisma.Decimal(value);
}

function assertPaidConstituent(
  linked: LockedLinkedInstallment,
  paymentId: string,
  paymentAmount: Prisma.Decimal.Value,
): void {
  const { installment } = linked;
  if (
    installment.status !== 'paid' ||
    installment.payment_id !== paymentId ||
    !exact(installment.paid_amount).equals(installment.amount)
  ) {
    throw new ConflictException(
      'Payment installment constituent is not a complete paid state',
    );
  }
  if (!exact(installment.amount).equals(paymentAmount)) {
    throw new BadRequestException(
      'Payment amount does not match its linked installment',
    );
  }
}

/** Reverse the exact installment constituent while downgrading received cash. */
export async function reverseLinkedInstallment(
  tx: Tx,
  linked: LockedLinkedInstallment,
  tenantId: string,
  paymentId: string,
  paymentAmount: Prisma.Decimal.Value,
): Promise<void> {
  assertPaidConstituent(linked, paymentId, paymentAmount);
  const result = await tx.payment_installments.updateMany({
    where: {
      id: linked.installment.id,
      tenant_id: tenantId,
      payment_id: paymentId,
      status: 'paid',
    },
    data: {
      status: 'pending',
      paid_amount: new Prisma.Decimal(0),
      paid_date: null,
      payment_id: null,
      updated_at: new Date(),
    },
  });
  if (result.count !== 1) {
    throw new ConflictException(
      'Payment installment changed while reversing its payment',
    );
  }
  await tx.payment_plans.updateMany({
    where: {
      id: linked.plan.id,
      tenant_id: tenantId,
      status: 'completed',
    },
    data: { status: 'active', updated_at: new Date() },
  });
}

/** Restore the same installment when a failed correction is re-credited. */
export async function restoreLinkedInstallment(
  tx: Tx,
  linked: LockedLinkedInstallment,
  tenantId: string,
  paymentId: string,
  paymentAmount: Prisma.Decimal.Value,
  paymentDate: Date,
): Promise<void> {
  const { installment } = linked;
  if (installment.status === 'paid' && installment.payment_id === paymentId) {
    assertPaidConstituent(linked, paymentId, paymentAmount);
    return;
  }
  if (installment.status !== 'pending' || installment.payment_id !== null) {
    throw new ConflictException(
      'Payment installment is already claimed by another payment',
    );
  }
  if (!exact(installment.amount).equals(paymentAmount)) {
    throw new BadRequestException(
      'Payment amount does not match its linked installment',
    );
  }
  const result = await tx.payment_installments.updateMany({
    where: {
      id: installment.id,
      tenant_id: tenantId,
      status: 'pending',
      payment_id: null,
    },
    data: {
      status: 'paid',
      paid_amount: installment.amount,
      paid_date: paymentDate,
      payment_id: paymentId,
      updated_at: new Date(),
    },
  });
  if (result.count !== 1) {
    throw new ConflictException(
      'Payment installment changed while restoring its payment',
    );
  }
  const open = await tx.payment_installments.count({
    where: {
      payment_plan_id: linked.plan.id,
      tenant_id: tenantId,
      deleted_at: null,
      status: { not: 'paid' },
    },
  });
  if (open === 0) {
    await tx.payment_plans.updateMany({
      where: {
        id: linked.plan.id,
        tenant_id: tenantId,
        status: { in: ['active', 'completed'] },
      },
      data: { status: 'completed', updated_at: new Date() },
    });
  }
}
