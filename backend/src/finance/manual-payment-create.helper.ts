import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { assertNoOverCollection } from './payments-invoice-guards';
import { resolvePaymentWriteCurrency } from './payment-write-currency.helper';
import { creditLockedRequired } from './required-invoice-credit.helper';
import { invoicePaymentAttemptKey } from './pending-payment-idempotency.helper';
import { lockPaymentReference } from './payment-reference-lock.helper';
import { DEFAULT_CURRENCY } from './currency-default';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from './finance-exact-relation-guard.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';

function manualMarker(token: string) {
  return { __manualInvoiceCredit: true, token };
}

function sameManualPayment(
  existing: {
    invoice_id: string | null;
    student_id: string;
    amount: Prisma.Decimal;
    currency: string | null;
    payment_method: string;
    payment_date: Date;
    status: string;
    organization_id: string | null;
    phone_number: string | null;
    notes: string | null;
    deleted_at: Date | null;
  },
  data: Prisma.paymentsUncheckedCreateInput,
): boolean {
  const requestedDate = data.payment_date as Date;
  return (
    existing.deleted_at === null &&
    existing.invoice_id === (data.invoice_id ?? null) &&
    existing.student_id === data.student_id &&
    existing.organization_id === (data.organization_id ?? null) &&
    existing.phone_number === (data.phone_number ?? null) &&
    existing.notes === (data.notes ?? null) &&
    new Prisma.Decimal(existing.amount).equals(
      new Prisma.Decimal(data.amount as Prisma.Decimal.Value),
    ) &&
    existing.payment_method === data.payment_method &&
    existing.payment_date.toISOString().slice(0, 10) ===
      requestedDate.toISOString().slice(0, 10) &&
    existing.status === (data.status ?? 'completed')
  );
}

async function findManualPaymentReplay(
  tx: Prisma.TransactionClient,
  tenantId: string,
  data: Prisma.paymentsUncheckedCreateInput,
  actorScope?: ActorOrganizationScope,
) {
  if (!data.payment_reference) return null;

  await lockPaymentReference(tx, tenantId, String(data.payment_reference));
  const duplicate = await tx.payments.findFirst({
    where: {
      payment_reference: data.payment_reference,
      tenant_id: tenantId,
    },
  });
  if (!duplicate) return null;

  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId: duplicate.id,
    context: 'Manual payment replay',
    actorScope,
  });
  const authorized = await tx.payments.findFirst({
    where: {
      id: duplicate.id,
      tenant_id: tenantId,
      deleted_at: null,
      ...paymentOrganizationWhere(actorScope, tenantId),
    },
    select: { id: true },
  });
  if (!authorized) {
    throw new ConflictException(
      'payment_reference is already reserved outside the authorized scope',
    );
  }

  if (!sameManualPayment(duplicate, data)) {
    throw new ConflictException(
      'payment_reference was already used for different payment terms',
    );
  }

  // Currency is backend-derived, not an HTTP input. For invoice-linked rows,
  // bind the persisted denomination to the same-tenant relation without
  // re-running mutable status/headroom checks: a paid or soft-deleted invoice
  // must not invalidate the exact replay of the operation that settled it.
  if (duplicate.invoice_id) {
    const invoice = await tx.invoices.findFirst({
      where: { id: duplicate.invoice_id, tenant_id: tenantId },
      select: { currency: true, organization_id: true },
    });
    if (
      !invoice ||
      (invoice.currency ?? DEFAULT_CURRENCY).toUpperCase() !==
        (duplicate.currency ?? DEFAULT_CURRENCY).toUpperCase() ||
      invoice.organization_id !== duplicate.organization_id
    ) {
      throw new ConflictException(
        'payment_reference was already used for different payment terms',
      );
    }
  }

  return duplicate;
}

async function claimManualInvoiceCredit(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
): Promise<{ key: string; token: string }> {
  const key = invoicePaymentAttemptKey(tenantId, invoiceId);
  const token = randomUUID();
  try {
    await tx.idempotency_keys.create({
      data: {
        key,
        tenant_id: tenantId,
        method: 'POST',
        path: `/finance/manual-invoice-credit/${invoiceId}`,
        response: manualMarker(token),
        expires_at: new Date(Date.now() + 5 * 60 * 1000),
      },
    });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      throw new BadRequestException(
        'A live gateway payment attempt exists for this invoice; resolve or cancel it before recording manual payment',
      );
    }
    throw error;
  }
  return { key, token };
}

export async function createManualPayment(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  data: Prisma.paymentsUncheckedCreateInput,
  actorScope?: ActorOrganizationScope,
) {
  return prisma.$transaction(async (tx) => {
    const replay = await findManualPaymentReplay(
      tx,
      tenantId,
      data,
      actorScope,
    );
    if (replay) return { payment: replay, created: false as const };

    const effectiveStatus = data.status ?? 'completed';
    const arbiter =
      data.invoice_id && effectiveStatus === 'completed'
        ? await claimManualInvoiceCredit(tx, tenantId, data.invoice_id)
        : null;
    const invoiceLock = data.invoice_id
      ? await lockAndAssertInvoiceRelations(tx, {
          tenantId,
          invoiceId: data.invoice_id,
          context: 'Manual payment invoice',
          actorScope,
        })
      : null;
    // Resolve/revalidate the exact outstanding balance only after winning the
    // same invoice key used by every provider initiation.
    const currency = await resolvePaymentWriteCurrency(tx, {
      tenantId,
      invoiceId: data.invoice_id,
      studentId: data.student_id,
      amount: data.amount,
    });

    if (data.receipt_number) {
      const duplicate = await tx.payments.findFirst({
        where: {
          receipt_number: data.receipt_number,
          tenant_id: tenantId,
          deleted_at: null,
        },
      });
      if (duplicate) {
        throw new BadRequestException(
          `Duplicate receipt: a payment with receipt '${data.receipt_number}' already exists`,
        );
      }
    }
    const created = await tx.payments.create({
      data: { ...data, tenant_id: tenantId, currency },
    });
    if (invoiceLock && created.status === 'completed') {
      await creditLockedRequired(tx, invoiceLock, created.amount);
      if (new Prisma.Decimal(created.amount ?? 0).greaterThan(0)) {
        await assertNoOverCollection(tx, tenantId, invoiceLock.invoiceId);
      }
    }
    await lockAndAssertPaymentRelations(tx, {
      tenantId,
      paymentId: created.id,
      context: 'Manual payment final state',
      actorScope,
    });
    if (invoiceLock) {
      await lockAndAssertInvoiceRelations(tx, {
        tenantId,
        invoiceId: invoiceLock.invoiceId,
        context: 'Manual payment invoice final state',
        actorScope,
      });
    }
    if (arbiter) {
      await tx.idempotency_keys.deleteMany({
        where: {
          key: arbiter.key,
          tenant_id: tenantId,
          response: { equals: manualMarker(arbiter.token) },
        },
      });
    }
    // CREATE audit inside the money transaction: the payment (and any invoice
    // credit) and its audit row commit or roll back together.
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'CREATE',
        resource_type: 'Payment',
        resource_id: created.id,
        changes: {
          amount:
            typeof data.amount === 'number'
              ? data.amount
              : new Prisma.Decimal(
                  data.amount as Prisma.Decimal.Value,
                ).toString(),
          ...(data.invoice_id ? { invoiceId: data.invoice_id } : {}),
          method: data.payment_method,
        },
        status: 'success',
      },
    });
    return { payment: created, created: true as const };
  });
}
