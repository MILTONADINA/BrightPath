import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { creditLockedRequired } from '../finance/required-invoice-credit.helper';
import { InvoiceOverCreditException } from '../finance/credit-invoice';
import { assertMpesaInvoiceCanSettle } from './financial-mpesa-settlement.guard';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
  type LockedInvoiceRelations,
} from '../finance/finance-exact-relation-guard.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { organizationScopeSql } from '../finance/finance-organization-scope.helper';

type PendingMpesaPayment = {
  id: string;
  student_id: string;
  invoice_id: string | null;
  metadata: unknown;
  currency?: string | null;
  amount?: Prisma.Decimal | number | string | null;
};

/** Atomically flip the payment and, when applicable, credit its invoice. */
export async function settleQueriedMpesaPayment(
  prisma: PrismaService,
  tenantId: string,
  payment: PendingMpesaPayment,
  newStatus: string,
  darajaResult: string,
  actorScope?: ActorOrganizationScope,
): Promise<boolean> {
  return prisma
    .$transaction(async (tx) => {
      await lockAndAssertPaymentRelations(tx, {
        tenantId,
        paymentId: payment.id,
        context: 'M-Pesa status settlement payment',
        actorScope,
      });
      const livePayment = await tx.payments.findFirst({
        where: {
          id: payment.id,
          tenant_id: tenantId,
          status: 'pending',
          deleted_at: null,
        },
        select: {
          id: true,
          student_id: true,
          invoice_id: true,
          metadata: true,
          currency: true,
          amount: true,
        },
      });
      if (!livePayment) return false;
      if (livePayment.student_id !== payment.student_id) {
        throw new ConflictException(
          'M-Pesa payment identity changed during provider confirmation',
        );
      }
      let lockedInvoice: LockedInvoiceRelations | null = null;
      if (newStatus === 'completed' && livePayment.invoice_id) {
        lockedInvoice = await lockAndAssertInvoiceRelations(tx, {
          tenantId,
          invoiceId: livePayment.invoice_id,
          context: 'M-Pesa status settlement invoice',
          actorScope,
        });
      }
      const flip = await tx.payments.updateMany({
        where: {
          id: payment.id,
          tenant_id: tenantId,
          student_id: payment.student_id,
          status: 'pending',
          deleted_at: null,
        },
        data: {
          status: newStatus,
          notes: `Daraja result: ${darajaResult}`,
          updated_at: new Date(),
        },
      });
      if (flip.count === 0) return false;
      if (newStatus === 'completed' && livePayment.invoice_id) {
        const invoice = await tx.invoices.findFirst({
          where: { id: livePayment.invoice_id, tenant_id: tenantId },
          select: { id: true, status: true, currency: true },
        });
        assertMpesaInvoiceCanSettle(
          invoice,
          livePayment.currency ?? null,
          livePayment.invoice_id,
        );
        if (!lockedInvoice) {
          throw new ConflictException('M-Pesa invoice lock was not retained');
        }
        await creditLockedRequired(tx, lockedInvoice, livePayment.amount);
      }
      await lockAndAssertPaymentRelations(tx, {
        tenantId,
        paymentId: payment.id,
        context: 'M-Pesa status settlement final payment graph',
        actorScope,
      });
      if (livePayment.invoice_id) {
        await lockAndAssertInvoiceRelations(tx, {
          tenantId,
          invoiceId: livePayment.invoice_id,
          context: 'M-Pesa status settlement final invoice graph',
          actorScope,
        });
      }
      return true;
    })
    .catch(async (error: unknown) => {
      if (
        newStatus !== 'completed' ||
        !(error instanceof InvoiceOverCreditException)
      ) {
        throw error;
      }
      // The invoice transaction has rolled back. Retain the whole captured amount
      // as completed, unlinked cash for reconciliation/refund; never clamp or lose it.
      return (
        (await quarantineProviderConfirmedMpesa(
          prisma,
          tenantId,
          payment,
          darajaResult,
          error,
          actorScope,
        )) !== null
      );
    });
}

/** Persist provider-confirmed cash that cannot be applied to its old invoice. */
export async function quarantineProviderConfirmedMpesa(
  prisma: PrismaService,
  tenantId: string,
  payment: PendingMpesaPayment,
  darajaResult: string,
  settlementError: unknown,
  actorScope?: ActorOrganizationScope,
): Promise<Date | null> {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<
      Array<{ id: string; invoice_id: string | null; metadata: unknown }>
    >(Prisma.sql`
      SELECT candidate.id, candidate.invoice_id, candidate.metadata
      FROM public.payments AS candidate
      WHERE candidate.id = ${payment.id}::uuid
        AND candidate.tenant_id = ${tenantId}::uuid
        AND candidate.student_id = ${payment.student_id}::uuid
        AND candidate.status = 'pending'
        AND candidate.deleted_at IS NULL
        ${organizationScopeSql(Prisma.sql`candidate.student_id`, actorScope)}
      FOR UPDATE OF candidate
    `);
    if (rows.length > 1) {
      throw new ConflictException('M-Pesa payment identity was ambiguous');
    }
    const live = rows[0];
    if (!live) return null;
    const now = new Date();
    const priorMetadata =
      live.metadata &&
      typeof live.metadata === 'object' &&
      !Array.isArray(live.metadata)
        ? live.metadata
        : {};
    const quarantined = await tx.payments.updateMany({
      where: {
        id: live.id,
        tenant_id: tenantId,
        status: 'pending',
        invoice_id: live.invoice_id,
        deleted_at: null,
      },
      data: {
        status: 'completed',
        invoice_id: null,
        notes: `Daraja result: ${darajaResult}`,
        updated_at: now,
        metadata: {
          ...priorMetadata,
          needs_review: true,
          quarantine_kind: 'captured_cash',
          quarantined_at: now.toISOString(),
          provider_confirmed: true,
          original_invoice_id: live.invoice_id,
          review_reason:
            settlementError instanceof Error
              ? settlementError.message
              : String(settlementError),
          resolved_by: 'status_query',
          resolved_at: now.toISOString(),
        },
      },
    });
    if (quarantined.count !== 1) {
      throw new NotFoundException('M-Pesa payment changed during quarantine');
    }
    return now;
  });
}
