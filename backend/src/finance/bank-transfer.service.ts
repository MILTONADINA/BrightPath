import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  resolveChargeContext,
  isValidChargeAmount,
  assertCallerLinkedToInvoiceStudent,
} from './finance-gateway-invoice.helper';
import { findRecentPendingPayment } from './pending-payment-idempotency.helper';
import { currentPaymentDateForWrite } from './payment-date-guard';
import { Prisma } from '@prisma/client';

/**
 * Parent/student self-service bank-transfer recording. The payer declares a
 * transfer they have ALREADY made into the school bank account; we persist a
 * PENDING `bank_transfer` payments row that an admin/finance user later
 * reconciles against the actual bank statement (the dialog is parent-facing, so
 * this must NOT use the Roles(ADMIN,FINANCE) POST /finance/payments path).
 *
 * Mirrors the gateway initiators' security posture exactly: tenant-scoped
 * invoice lookup, the SAME assertCallerLinkedToInvoiceStudent per-charge
 * ownership check (so a parent/student can only pay their OWN child/self
 * invoice), student_id DERIVED from the invoice (never the client body), amount
 * capped at the invoice balance, and R77-02 recent-window idempotency so a
 * double-submit reuses the existing pending row instead of duplicating it.
 */
@Injectable()
export class BankTransferService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * Parent/student-readable list of the tenant's ACTIVE bank accounts, exposing
   * ONLY the non-sensitive fields a payer needs to make a transfer (no balances,
   * no swift/branch codes, no transactions). Gated to PAY_ROLES on the
   * controller; tenant is resolved from the caller's JWT (never a client param)
   * so a payer can only ever see their OWN school's accounts. Primary account
   * first so the dialog's `[0]` is the configured primary when one exists.
   */
  async listPayableAccounts(userId: string): Promise<
    Array<{
      id: string;
      bank_name: string;
      account_name: string;
      account_number: string;
      currency: string;
    }>
  > {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.bank_accounts.findMany({
      where: { tenant_id: t, is_active: true },
      orderBy: [{ is_primary: 'desc' }, { created_at: 'asc' }],
      take: 100,
      select: {
        id: true,
        bank_name: true,
        account_name: true,
        account_number: true,
        currency: true,
      },
    });
    return rows.map((r) => ({
      id: r.id,
      bank_name: r.bank_name,
      account_name: r.account_name,
      account_number: r.account_number,
      currency: r.currency ?? 'KES',
    }));
  }

  async recordBankTransfer(
    userId: string,
    dto: {
      invoice_id: string;
      amount: string;
      payment_reference?: string;
      notes?: string;
      bank_account_id?: string;
    },
    nowMs: number,
    authorizedRoles?: string[],
  ): Promise<{ id: string; status: 'pending' }> {
    const t = await this.tenant(userId);
    if (!t)
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'No tenant');
    // Tenant-scoped invoice; null = not in this tenant (blocks cross-tenant ids).
    const ctx = await resolveChargeContext(this.prisma, t, dto.invoice_id);
    if (!ctx)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Invoice not found',
        { invoiceId: dto.invoice_id },
      );
    if (!isValidChargeAmount(dto.amount, ctx.balance))
      throw new DomainException(
        ErrorCode.PAYMENT_INVALID_AMOUNT,
        'Amount must be positive and not exceed the invoice balance',
        { invoiceId: dto.invoice_id, balance: ctx.balance },
      );
    // Per-charge ownership: a parent/student not linked to the invoice's student
    // is rejected (403) BEFORE any write; staff pass through.
    await assertCallerLinkedToInvoiceStudent(
      this.prisma,
      userId,
      t,
      ctx,
      authorizedRoles,
    );
    const amount = new Prisma.Decimal(dto.amount).toFixed(2);
    // R77-02 idempotency: a double-submit short-circuits to the recent pending row.
    const dup = await findRecentPendingPayment(this.prisma, {
      tenantId: t,
      invoiceId: dto.invoice_id,
      amount,
      paymentMethod: 'bank_transfer',
      nowMs,
    });
    if (dup) return { id: dup.id, status: 'pending' };
    const pay = await this.prisma.payments.create({
      data: {
        tenant_id: t,
        invoice_id: dto.invoice_id,
        // student_id is DERIVED from the tenant-scoped invoice, never the client.
        student_id: ctx.studentId,
        amount,
        // Carried from the invoice, not defaulted. payments.currency is
        // @default("KES"), so omitting it stamped every bank transfer as KES —
        // a USD or NGN invoice would be settled by a payment row claiming a
        // different currency, and reconciliation would sum them together.
        // resolveChargeContext lowercases; payments.currency is VARCHAR(3) and
        // the rest of finance compares uppercase ISO codes.
        currency: ctx.currency.toUpperCase(),
        payment_method: 'bank_transfer',
        payment_reference: dto.payment_reference ?? null,
        // receipt_number is required + uniquely indexed per tenant; the payer's
        // bank reference may be absent or non-unique, so mint a stable
        // server-side receipt the admin reconciliation flow keys on.
        receipt_number: `BT-${nowMs}-${dto.invoice_id.slice(0, 8)}`,
        payment_date: await currentPaymentDateForWrite(this.prisma, t),
        status: 'pending',
        notes: dto.notes ?? null,
        metadata: dto.bank_account_id
          ? { bank_account_id: dto.bank_account_id }
          : undefined,
      },
      select: { id: true },
    });
    return { id: pay.id, status: 'pending' };
  }
}
