import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveChargeContext,
  isValidChargeAmount,
  assertCallerLinkedToInvoiceStudent,
} from './finance-gateway-invoice.helper';
import { findRecentPendingPayment } from './pending-payment-idempotency.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { BankInitiateDto } from './dto/payments-gateway.dto';

/**
 * Bank-transfer payment initiation. A bank transfer has NO external gateway: it
 * records the payer's intent to settle a specific invoice by manual deposit, so
 * we write a single pending payments row for later reconciliation (a webhook /
 * bursar confirms it). Security mirrors FinanceMomoService.initiate exactly —
 * the amount is anchored to the tenant-scoped invoice balance (never the raw
 * client amount), student_id is derived from the invoice, a PARENT/STUDENT
 * caller must be linked to that student, and the JWT tenant always wins.
 */
@Injectable()
export class FinanceBankService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async bankInitiate(
    userId: string,
    dto: BankInitiateDto,
    authorizedRoles?: string[],
  ): Promise<{ id: string }> {
    const t = await this.tenant(userId);
    if (!t) throw new NotFoundException('No tenant for user');

    // payment_reference is the tenant-scoped invoice id (the portal's cross-
    // gateway `reference`). Anchor the amount to the invoice balance — never
    // trust the client amount — and derive the student from the invoice.
    const invoiceId = dto.payment_reference;
    const ctx = await resolveChargeContext(this.prisma, t, invoiceId);
    if (!ctx) throw new NotFoundException('Invoice not found');
    if (!isValidChargeAmount(dto.amount, ctx.balance)) {
      throw new BadRequestException('Invalid amount for invoice balance');
    }

    // A PARENT/STUDENT caller must be linked to the invoice's student (403 if
    // not) so a family cannot record a transfer against another family's invoice.
    await assertCallerLinkedToInvoiceStudent(
      this.prisma,
      userId,
      t,
      ctx,
      authorizedRoles,
    );

    // Idempotency: a double-submit must not write a second pending row.
    const dup = await findRecentPendingPayment(this.prisma, {
      tenantId: t,
      invoiceId,
      amount: dto.amount,
      paymentMethod: 'bank_transfer',
      nowMs: Date.now(),
    });
    if (dup) return { id: dup.id };

    // Unique per-tenant reference/receipt (payment_reference + receipt_number
    // are both uniquely constrained per tenant); the invoice id would collide
    // across partial payments, so mint a fresh one.
    const ref = `BANK-${randomUUID()}`;
    const created = await this.prisma.payments.create({
      data: {
        tenant_id: t,
        invoice_id: invoiceId,
        student_id: ctx.studentId,
        amount: dto.amount,
        // Same omission as bank-transfer.service.ts: payments.currency
        // defaults to KES, so a non-KES invoice was settled by a row claiming
        // KES. Carried from the invoice via the charge context.
        currency: ctx.currency.toUpperCase(),
        payment_method: 'bank_transfer',
        payment_reference: ref,
        receipt_number: ref,
        payment_date: await resolveTenantLocalDate(this.prisma, t),
        status: 'pending',
        ...(dto.description ? { notes: dto.description } : {}),
      },
      select: { id: true },
    });
    return { id: created.id };
  }
}
