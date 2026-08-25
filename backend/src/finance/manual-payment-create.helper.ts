import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { assertNoOverCollection } from './payments-invoice-guards';
import { resolvePaymentWriteCurrency } from './payment-write-currency.helper';
import { creditRequired } from './required-invoice-credit.helper';
import { invoicePaymentAttemptKey } from './pending-payment-idempotency.helper';
import { lockPaymentReference } from './payment-reference-lock.helper';

function manualMarker(token: string) {
  return { __manualInvoiceCredit: true, token };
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
  data: Prisma.paymentsUncheckedCreateInput,
) {
  return prisma.$transaction(async (tx) => {
    const arbiter =
      data.invoice_id && data.status === 'completed'
        ? await claimManualInvoiceCredit(tx, tenantId, data.invoice_id)
        : null;
    // Resolve/revalidate the exact outstanding balance only after winning the
    // same invoice key used by every provider initiation.
    const currency = await resolvePaymentWriteCurrency(tx, {
      tenantId,
      invoiceId: data.invoice_id,
      studentId: data.student_id,
      amount: data.amount,
    });

    if (data.payment_reference) {
      await lockPaymentReference(tx, tenantId, String(data.payment_reference));
    }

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
    if (data.payment_reference) {
      const duplicate = await tx.payments.findFirst({
        where: {
          payment_reference: data.payment_reference,
          tenant_id: tenantId,
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new BadRequestException(
          `Duplicate payment: a payment with reference '${data.payment_reference}' already exists`,
        );
      }
    }

    const created = await tx.payments.create({
      data: { ...data, tenant_id: tenantId, currency },
    });
    if (data.invoice_id && created.status === 'completed') {
      await creditRequired(tx, tenantId, data.invoice_id, created.amount);
      if (new Prisma.Decimal(created.amount ?? 0).greaterThan(0)) {
        await assertNoOverCollection(tx, tenantId, data.invoice_id);
      }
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
    return created;
  });
}
