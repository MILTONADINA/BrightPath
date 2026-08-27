import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { createPaymentWithReceiptRetry } from './financial-receipt-number.helper';
import { resolvePaymentStudentContext } from './financial-payment-student.helper';
import {
  findDuplicatePayment,
  lockKeylessPayment,
} from './financial-payment-dedup.helper';
import {
  currencyForRecordedPayment,
  resolveTenantCurrency,
} from './financial-currency.helper';
import {
  assertPaymentDateNotFuture,
  currentPaymentDateForWrite,
} from '../finance/payment-date-guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  getLegacyFeeStats,
  getLegacyReceipt,
  listLegacyPayments,
} from './financial-payment-read.helper';
import {
  creditRecordPaymentInvoice,
  resolveRecordPaymentInvoice,
} from './financial-payment-invoice-scope.helper';
import { RecordPaymentDto } from './record-payment.dto';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from '../finance/finance-exact-relation-guard.helper';

@Injectable()
export class FinancialPaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- PAYMENTS ----
  async recordPayment(
    tenantId: string,
    userId: string,
    data: RecordPaymentDto,
    scope?: ActorOrganizationScope,
  ) {
    const amount = new Prisma.Decimal(data.amount);
    const tenantCurrency = await resolveTenantCurrency(this.prisma, tenantId);
    const invoiceId = data.invoice_id;
    // DTO field is transaction_reference (old payment_reference never matched whitelist).
    const ref = data.transaction_reference;
    // NOT-NULL @db.Date: default to tenant-LOCAL date (UTC new Date() is off-by-one).
    const paymentDate: Date = data.payment_date
      ? (await assertPaymentDateNotFuture(
          this.prisma,
          tenantId,
          data.payment_date,
        ))!
      : await currentPaymentDateForWrite(this.prisma, tenantId);

    return this.prisma.$transaction(async (tx) => {
      const { invoice, total, lockedInvoice } =
        await resolveRecordPaymentInvoice(
          tx,
          tenantId,
          invoiceId,
          amount,
          scope,
        );
      const { studentId, organizationId } = await resolvePaymentStudentContext(
        tx as unknown as PrismaService,
        tenantId,
        invoice,
        data,
        scope,
      );

      // R72-14: UNCONDITIONAL idempotency — ref rejects a replay; else a short-window natural-key match is a double-submit → return existing.
      const dedupArgs = {
        transactionReference: ref,
        invoiceId,
        studentId,
        amount,
        paymentMethod: data.payment_method,
        paymentDate,
      };
      // No DB uniqueness backs a keyless cash payment. Serialize this natural
      // key so the waiter performs its duplicate read after the winner commits.
      await lockKeylessPayment(tx, tenantId, dedupArgs);
      const dup = await findDuplicatePayment(tx.payments, tenantId, dedupArgs);
      if (dup) {
        await lockAndAssertPaymentRelations(tx, {
          tenantId,
          paymentId: dup.id,
          context: 'Legacy record-payment replay',
          actorScope: scope,
        });
        const existing = await tx.payments.findFirst({
          where: { id: dup.id, tenant_id: tenantId },
        });
        if (existing) return existing;
      }

      // Bounded P2002-retry: a rare per-tenant receipt_number collision
      // regenerates instead of 500-ing the payment.
      const payment = await createPaymentWithReceiptRetry(tx.payments, 'RCP', {
        tenant_id: tenantId,
        student_id: studentId,
        organization_id: organizationId,
        amount,
        payment_method: data.payment_method,
        payment_date: paymentDate,
        status: 'completed',
        // An invoice-linked payment must carry the SAME unit as the debt.
        // Otherwise a USD invoice can be incremented by a default-KES row as
        // though the numeric values were directly comparable.
        currency: currencyForRecordedPayment(invoice, tenantCurrency),
        payment_reference: ref,
        notes: data.notes,
        invoice_id: invoiceId,
        processed_by: userId,
      });

      if (invoiceId && invoice) {
        if (!lockedInvoice) {
          throw new Error('Record-payment invoice capability was not retained');
        }
        await creditRecordPaymentInvoice(tx, {
          tenantId,
          invoiceId,
          amount,
          total,
          lockedInvoice,
        });
      }
      await lockAndAssertPaymentRelations(tx, {
        tenantId,
        paymentId: payment.id,
        context: 'Legacy record-payment final payment graph',
        actorScope: scope,
      });
      if (invoiceId) {
        await lockAndAssertInvoiceRelations(tx, {
          tenantId,
          invoiceId,
          context: 'Legacy record-payment final invoice graph',
          actorScope: scope,
        });
      }
      return payment;
    });
  }

  async findAllPayments(
    tenantId: string,
    query: Record<string, unknown>,
    scope?: ActorOrganizationScope,
  ) {
    return listLegacyPayments(this.prisma, tenantId, query, scope);
  }

  // R55-01: restrict a parent/student caller to their OWN children (anti cross-family IDOR).
  async getReceipt(
    tenantId: string,
    id: string,
    parentScopeUserId?: string,
    scope?: ActorOrganizationScope,
  ) {
    return getLegacyReceipt(
      this.prisma,
      tenantId,
      id,
      parentScopeUserId,
      scope,
    );
  }

  // ---- STATS ----
  async getFeeStats(tenantId: string, scope?: ActorOrganizationScope) {
    return getLegacyFeeStats(this.prisma, tenantId, scope);
  }
}
