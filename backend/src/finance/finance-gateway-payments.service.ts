import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import {
  resolveChargeContext,
  isValidChargeAmount,
  assertCallerLinkedToInvoiceStudent,
} from './finance-gateway-invoice.helper';
import { resolveAccessibleStudentIds } from './payments-scope.util';
import { resolvePaymentAuthorizedRoles } from './payments-roles.util';
import {
  mpesaDuplicatePendingResponse,
  releaseInvoicePaymentAttempt,
  reserveInvoicePaymentAttempt,
} from './pending-payment-idempotency.helper';
import { raiseMpesaStkPush } from './mpesa-stk-push.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

type MpesaResult = {
  paymentId: string;
  checkoutRequestId: string;
  status: 'initiated' | 'pending' | 'completed' | 'failed';
};

/** M-Pesa STK-push initiation + status; encrypted creds via gateway settings. */
@Injectable()
export class FinanceGatewayPaymentsService {
  private readonly logger = new Logger(FinanceGatewayPaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateways: FinanceGatewaySettingsService,
  ) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * Tenant-scoped M-Pesa STK status. R7-26: a PARENT/STUDENT-only caller is ALSO
   * constrained to their accessible student_ids so they can't read another
   * family's status/receipt/metadata by guessing a CheckoutRequestID. Staff keep
   * the tenant-wide read; receipt_number OR-arm matches legacy swapped rows. */
  async mpesaStatus(
    userId: string,
    checkoutRequestId: string,
    authorizedRoles?: string[],
  ) {
    const t = await this.tenant(userId);
    if (!t)
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'No tenant');
    const notFound = () =>
      new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Payment not found', {
        checkoutRequestId,
      });
    const roles = await resolvePaymentAuthorizedRoles(
      this.prisma,
      userId,
      t,
      authorizedRoles,
    );
    if (roles.length === 0) throw notFound();
    const studentIds = await resolveAccessibleStudentIds(
      this.prisma,
      userId,
      t,
      roles,
    );
    if (studentIds !== null && studentIds.length === 0) throw notFound();
    const pay = await this.prisma.payments.findFirst({
      where: {
        tenant_id: t,
        OR: [
          { payment_reference: checkoutRequestId },
          { receipt_number: checkoutRequestId },
        ],
        ...(studentIds !== null ? { student_id: { in: studentIds } } : {}),
      },
      select: { id: true, status: true, receipt_number: true, metadata: true },
      orderBy: { payment_date: 'desc' },
    });
    if (!pay) throw notFound();
    return pay;
  }

  private async pendingPayment(
    tenantId: string,
    invoiceId: string,
    studentId: string,
    amount: number, // justified: provider amount is validated before this @db.Decimal write.
    method: string,
    reference: string,
  ): Promise<string> {
    const pay = await this.prisma.payments.create({
      data: {
        tenant_id: tenantId,
        invoice_id: invoiceId,
        student_id: studentId,
        amount,
        payment_method: method,
        payment_reference: reference,
        receipt_number: reference,
        // payment_date is @db.Date (date-only). Writing new Date() (a UTC
        // timestamp) truncates to the UTC calendar date — off-by-one for an
        // early-morning create in a UTC+ tenant (and payment_date is indexed +
        // surfaces on receipts). Store the tenant-LOCAL calendar date.
        payment_date: await resolveTenantLocalDate(this.prisma, tenantId),
        status: 'pending',
      },
      select: { id: true },
    });
    return pay.id;
  }

  async initiateMpesa(
    userId: string,
    dto: { invoiceId: string; phoneNumber: string; amount: number }, // justified: M-Pesa guard requires a validated whole-shilling value.
    nowMs: number,
    authorizedRoles?: string[],
  ): Promise<MpesaResult> {
    const failed: MpesaResult = {
      paymentId: '',
      checkoutRequestId: '',
      status: 'failed',
    };
    const t = await this.tenant(userId);
    const cfg = await this.gateways.getForCharge(userId, 'mpesa');
    if (!t || !cfg || !cfg.is_enabled) return failed;
    // M-Pesa settles KES in whole shillings. Reject, rather than round, so an
    // exact fractional invoice balance cannot be charged and credited higher.
    if (!Number.isSafeInteger(dto.amount)) return failed;
    // Anchor the amount to the tenant-scoped invoice balance (block cross-tenant invoices, zero/negative + overcharge beyond what is owed).
    const ctx = await resolveChargeContext(this.prisma, t, dto.invoiceId);
    if (!ctx || !isValidChargeAmount(dto.amount, ctx.balance)) return failed;
    // R16-02: block a parent/student paying against / probing another family's invoice (staff pass; non-linked parent -> 403).
    await assertCallerLinkedToInvoiceStudent(
      this.prisma,
      userId,
      t,
      ctx,
      authorizedRoles,
    );
    // R77-02 idempotency: short-circuit a double-click/offline-replay to any
    // recent still-pending M-Pesa row using the validated whole-shilling amount.
    const dupResp = await mpesaDuplicatePendingResponse(this.prisma, {
      tenantId: t,
      invoiceId: dto.invoiceId,
      amount: Math.round(dto.amount),
      nowMs,
    });
    if (dupResp) return dupResp;
    const reservation = await reserveInvoicePaymentAttempt(this.prisma, {
      tenantId: t,
      invoiceId: dto.invoiceId,
      paymentMethod: 'mpesa',
      nowMs,
    });
    if (!reservation) return failed;
    // Phase 1: raise the STK prompt. A provider failure moved no money, so `failed` is safe — but log it (the old `catch {}` hid gateway outages).
    let checkoutRequestId: string;
    try {
      checkoutRequestId = await raiseMpesaStkPush(cfg, dto, nowMs);
    } catch (err) {
      this.logger.error(
        `M-Pesa STK push failed for invoice ${dto.invoiceId} (tenant ${t}): ${(err as Error)?.message ?? err}`,
      );
      await releaseInvoicePaymentAttempt(this.prisma, reservation, 'mpesa');
      return failed;
    }
    // Phase 2: persist the pending row. CRITICAL — prompt is live; a persist failure must surface (502) + log, not swallow into a silent `failed` orphan.
    const reference = checkoutRequestId || `mpesa-${nowMs}`;
    try {
      const paymentId = await this.pendingPayment(
        t,
        dto.invoiceId,
        ctx.studentId,
        Math.round(dto.amount), // DTO + service guards prove this is already a whole-shilling amount.
        'mpesa',
        reference,
      );
      return { paymentId, checkoutRequestId, status: 'pending' };
    } catch (err) {
      this.logger.error(
        `M-Pesa STK push raised for invoice ${dto.invoiceId} (tenant ${t}, ref ${reference}) but the pending payments row failed to persist — manual reconciliation required: ${(err as Error)?.message ?? err}`,
      );
      throw new DomainException(
        ErrorCode.PAYMENT_GATEWAY_ERROR,
        'Payment was initiated but could not be recorded. Please contact support before retrying.',
        { checkoutRequestId: reference, invoiceId: dto.invoiceId },
      );
    }
  }
}
