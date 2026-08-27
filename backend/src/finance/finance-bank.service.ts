import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveLockedChargeContext,
  isValidChargeAmount,
  lockAndAssertCallerLinkedToInvoiceStudent,
} from './finance-gateway-invoice.helper';
import {
  findRecentPendingPayment,
  reserveInvoicePaymentAttempt,
  waitForWinningPendingPayment,
} from './pending-payment-idempotency.helper';
import { BankInitiateDto } from './dto/payments-gateway.dto';
import { createBankPendingPayment } from './bank-pending-payment.helper';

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

    const invoiceId = dto.payment_reference;
    const attempt = {
      tenantId: t,
      invoiceId,
      amount: dto.amount,
      paymentMethod: 'bank_transfer',
      nowMs: Date.now(),
    };

    const created = await this.prisma.$transaction(async (tx) => {
      // Derive, authorize, reserve, and persist from one locked snapshot. A
      // relation/FK change can no longer turn a valid family check into a bank
      // intent for another student or stamp stale organization/currency data.
      const ctx = await resolveLockedChargeContext(tx, t, invoiceId);
      if (!ctx) throw new NotFoundException('Invoice not found');
      await lockAndAssertCallerLinkedToInvoiceStudent(
        tx,
        userId,
        t,
        ctx,
        authorizedRoles,
      );
      if (!isValidChargeAmount(dto.amount, ctx.balance)) {
        throw new BadRequestException('Invalid amount for invoice balance');
      }
      const reservation = await reserveInvoicePaymentAttempt(tx, attempt);
      if (!reservation) return null;
      const dup = await findRecentPendingPayment(tx, attempt);
      if (dup) return { id: dup.id };
      return {
        id: await createBankPendingPayment(tx, {
          tenantId: t,
          invoiceId,
          amount: dto.amount,
          description: dto.description,
        }),
      };
    });
    if (!created) {
      const winner = await waitForWinningPendingPayment(this.prisma, attempt);
      if (winner) return { id: winner.id };
      throw new ConflictException('A payment is already pending for invoice');
    }
    return created;
  }
}
