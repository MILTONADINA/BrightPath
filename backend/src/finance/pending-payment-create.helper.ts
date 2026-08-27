import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { CreatePendingPaymentDto } from './dto/create-pending-payment.dto';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';
import { currentPaymentDateForWrite } from './payment-date-guard';
import { lockPaymentReference } from './payment-reference-lock.helper';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from './finance-exact-relation-guard.helper';

const replaySelect = {
  id: true,
  invoice_id: true,
  student_id: true,
  amount: true,
  currency: true,
  payment_method: true,
  organization_id: true,
  invoices: {
    select: {
      tenant_id: true,
      student_id: true,
      currency: true,
      organization_id: true,
    },
  },
} satisfies Prisma.paymentsSelect;

type ReplayRow = Prisma.paymentsGetPayload<{ select: typeof replaySelect }>;

function replayResult(
  row: ReplayRow,
  expected: {
    invoiceId: string;
    studentId: string;
    amount: string;
    currency: string;
    paymentMethod: 'online';
    organizationId: string | null;
  },
): { paymentId: string } {
  const matches =
    row.invoice_id === expected.invoiceId &&
    row.student_id === expected.studentId &&
    new Prisma.Decimal(row.amount).equals(expected.amount) &&
    (row.currency ?? 'KES').toUpperCase() === expected.currency &&
    row.payment_method === expected.paymentMethod &&
    row.organization_id === expected.organizationId;
  if (!matches) {
    throw new ConflictException(
      'paymentIntentId was already used for different payment terms',
    );
  }
  return { paymentId: row.id };
}

function committedReplayResult(
  row: ReplayRow,
  dto: CreatePendingPaymentDto,
  tenantId: string,
): { paymentId: string } {
  const invoice = row.invoices;
  const currency = (row.currency ?? 'KES').toUpperCase();
  const invoiceCurrency = (invoice?.currency ?? 'KES').toUpperCase();
  const matches =
    row.invoice_id === dto.invoiceId &&
    new Prisma.Decimal(row.amount).equals(dto.amount) &&
    row.payment_method === 'online' &&
    invoice?.tenant_id === tenantId &&
    row.student_id === invoice.student_id &&
    row.organization_id === invoice.organization_id &&
    currency === invoiceCurrency &&
    /^[A-Z]{3}$/.test(currency) &&
    (row.organization_id === null || typeof row.organization_id === 'string');
  if (!matches) {
    throw new ConflictException(
      'paymentIntentId was already used for different payment terms',
    );
  }
  return { paymentId: row.id };
}

/** Create a pending provider placeholder, or replay only its exact payload. */
export async function createOrReplayPendingPayment(
  prisma: PrismaService,
  tenantId: string,
  dto: CreatePendingPaymentDto,
  actorScope?: ActorOrganizationScope,
): Promise<{ paymentId: string }> {
  const baseWhere = {
    tenant_id: tenantId,
    payment_reference: dto.paymentIntentId,
    deleted_at: null,
  };
  const readReplay = async (tx: Prisma.TransactionClient) => {
    const base = await tx.payments.findFirst({
      where: baseWhere,
      select: { id: true },
    });
    if (!base) return null;
    await lockAndAssertPaymentRelations(tx, {
      tenantId,
      paymentId: base.id,
      context: 'Pending payment replay',
      actorScope,
    });
    const authorized = await tx.payments.findFirst({
      where: {
        ...baseWhere,
        id: base.id,
        ...paymentOrganizationWhere(actorScope, tenantId),
      },
      select: replaySelect,
    });
    if (!authorized) {
      throw new ConflictException(
        'paymentIntentId is already reserved outside the authorized scope',
      );
    }
    return committedReplayResult(authorized, dto, tenantId);
  };

  try {
    return await prisma.$transaction(async (tx) => {
      await lockPaymentReference(tx, tenantId, dto.paymentIntentId);
      const replay = await readReplay(tx);
      if (replay) return replay;

      await lockAndAssertInvoiceRelations(tx, {
        tenantId,
        invoiceId: dto.invoiceId,
        context: 'Pending payment invoice',
        actorScope,
      });
      const invoice = await tx.invoices.findFirst({
        where: {
          id: dto.invoiceId,
          tenant_id: tenantId,
          deleted_at: null,
          ...invoiceOrganizationWhere(actorScope, tenantId),
        },
        select: { student_id: true, currency: true, organization_id: true },
      });
      if (!invoice) throw new NotFoundException('Invoice not found');

      const expected = {
        invoiceId: dto.invoiceId,
        studentId: invoice.student_id,
        amount: dto.amount,
        currency: (invoice.currency ?? 'KES').toUpperCase(),
        paymentMethod: 'online' as const,
        organizationId: invoice.organization_id,
      };
      const payment = await tx.payments.create({
        data: {
          tenant_id: tenantId,
          invoice_id: dto.invoiceId,
          student_id: invoice.student_id,
          amount: dto.amount,
          currency: expected.currency,
          payment_method: 'online',
          payment_reference: dto.paymentIntentId,
          receipt_number: dto.paymentIntentId,
          payment_date: await currentPaymentDateForWrite(
            tx as unknown as PrismaService,
            tenantId,
          ),
          status: 'pending',
          organization_id: invoice.organization_id,
        },
        select: { id: true },
      });
      await lockAndAssertPaymentRelations(tx, {
        tenantId,
        paymentId: payment.id,
        context: 'Pending payment result',
        actorScope,
      });
      return replayResult(
        {
          ...payment,
          invoice_id: expected.invoiceId,
          student_id: expected.studentId,
          amount: new Prisma.Decimal(expected.amount),
          currency: expected.currency,
          payment_method: expected.paymentMethod,
          organization_id: expected.organizationId,
          invoices: {
            tenant_id: tenantId,
            student_id: expected.studentId,
            currency: expected.currency,
            organization_id: expected.organizationId,
          },
        },
        expected,
      );
    });
  } catch (error) {
    if ((error as { code?: string })?.code !== 'P2002') throw error;
    return prisma.$transaction(async (tx) => {
      await lockPaymentReference(tx, tenantId, dto.paymentIntentId);
      const winner = await readReplay(tx);
      if (winner) return winner;
      throw new ConflictException(
        'paymentIntentId is already reserved outside the authorized scope',
      );
    });
  }
}
