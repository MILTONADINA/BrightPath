import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  resolveChargeContext,
  isValidChargeAmount,
  assertCallerLinkedToInvoiceStudent,
} from './finance-gateway-invoice.helper';
import { currentPaymentDateForWrite } from './payment-date-guard';
import { Prisma } from '@prisma/client';
import {
  createOrReplayBankTransfer,
  normalizeBankTransferReference,
} from './bank-transfer-idempotency.helper';
import {
  assertPayableBankDestination,
  payableBankAccountWhere,
} from './bank-transfer-destination.helper';
import { DEFAULT_CURRENCY } from './currency-default';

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
 * capped at the invoice balance, and a required bank reference reserved by the
 * database so a replay is exact and concurrent submissions cannot duplicate it.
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
  async listPayableAccounts(
    userId: string,
    invoiceId: string,
    authorizedRoles?: string[],
  ): Promise<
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
    const ctx = await resolveChargeContext(this.prisma, t, invoiceId);
    if (!ctx)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Invoice not found',
        { invoiceId },
      );
    await assertCallerLinkedToInvoiceStudent(
      this.prisma,
      userId,
      t,
      ctx,
      authorizedRoles,
    );
    const rows = await this.prisma.bank_accounts.findMany({
      where: payableBankAccountWhere(t, ctx.currency),
      orderBy: [{ is_primary: 'desc' }, { created_at: 'asc' }],
      take: 100,
      select: {
        id: true,
        bank_name: true,
        account_name: true,
        account_number: true,
        currency: true,
        is_primary: true,
      },
    });
    if (rows.filter((row) => row.is_primary === true).length > 1) {
      throw new ConflictException({
        code: 'BANK_ACCOUNT_PRIMARY_AMBIGUOUS',
        message:
          'Multiple primary bank accounts are configured; transfer instructions are unavailable until an administrator resolves them.',
      });
    }
    return rows.map((r) => ({
      id: r.id,
      bank_name: r.bank_name,
      account_name: r.account_name,
      account_number: r.account_number,
      currency: (r.currency ?? DEFAULT_CURRENCY).toUpperCase(),
    }));
  }

  async recordBankTransfer(
    userId: string,
    dto: {
      invoice_id: string;
      amount: string;
      payment_reference: string;
      notes?: string;
      bank_account_id: string;
    },
    nowMs: number,
    authorizedRoles?: string[],
  ): Promise<{ id: string; status: string }> {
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
    await assertPayableBankDestination(
      this.prisma,
      t,
      dto.bank_account_id,
      ctx.currency,
    );
    const amount = new Prisma.Decimal(dto.amount).toFixed(2);
    return createOrReplayBankTransfer(this.prisma, {
      tenantId: t,
      invoiceId: dto.invoice_id,
      studentId: ctx.studentId,
      organizationId: ctx.organizationId,
      amount: new Prisma.Decimal(amount),
      currency: ctx.currency.toUpperCase(),
      reference: normalizeBankTransferReference(dto.payment_reference),
      paymentDate: await currentPaymentDateForWrite(this.prisma, t),
      nowMs,
      notes: dto.notes,
      bankAccountId: dto.bank_account_id,
    });
  }
}
