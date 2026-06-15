import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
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
import { resolveCallerRoles } from './payments-roles.util';

type MpesaResult = {
  paymentId: string;
  checkoutRequestId: string;
  status: 'initiated' | 'pending' | 'completed' | 'failed';
};

const pad = (n: number) => String(n).padStart(2, '0');
const mpesaTimestamp = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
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
    userRoles: string[] = [],
  ) {
    const t = await this.tenant(userId);
    if (!t)
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'No tenant');
    const notFound = () =>
      new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Payment not found', {
        checkoutRequestId,
      });
    // Derive roles from the DB when none forwarded (an empty list must not pass as "staff" and bypass the family scope).
    const roles =
      userRoles.length > 0
        ? userRoles
        : await resolveCallerRoles(this.prisma, userId, t);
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
    amount: number,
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
        payment_date: new Date(),
        status: 'pending',
      },
      select: { id: true },
    });
    return pay.id;
  }

  async initiateMpesa(
    userId: string,
    dto: { invoiceId: string; phoneNumber: string; amount: number },
    nowMs: number,
  ): Promise<MpesaResult> {
    const failed: MpesaResult = {
      paymentId: '',
      checkoutRequestId: '',
      status: 'failed',
    };
    const t = await this.tenant(userId);
    const cfg = await this.gateways.getForCharge(userId, 'mpesa');
    if (!t || !cfg || !cfg.is_enabled) return failed;
    // Anchor the amount to the tenant-scoped invoice balance (block cross-tenant invoices, zero/negative + overcharge beyond what is owed).
    const ctx = await resolveChargeContext(this.prisma, t, dto.invoiceId);
    if (!ctx || !isValidChargeAmount(dto.amount, ctx.balance)) return failed;
    // R16-02: block a parent/student paying against / probing another family's invoice (staff pass; non-linked parent -> 403).
    await assertCallerLinkedToInvoiceStudent(this.prisma, userId, t, ctx);
    // Phase 1: raise the STK prompt. A provider failure moved no money, so `failed` is safe — but log it (the old `catch {}` hid gateway outages).
    let checkoutRequestId: string;
    try {
      const base = cfg.is_sandbox
        ? 'https://sandbox.safaricom.co.ke'
        : 'https://api.safaricom.co.ke';
      const auth = Buffer.from(
        `${cfg.consumer_key as string}:${cfg.consumer_secret as string}`,
      ).toString('base64');
      const tokenRes = await axios.get(
        `${base}/oauth/v1/generate?grant_type=client_credentials`,
        { headers: { Authorization: `Basic ${auth}` }, timeout: 10000 },
      );
      const token = (tokenRes.data as { access_token: string }).access_token;
      const ts = mpesaTimestamp(nowMs);
      const shortcode = cfg.business_shortcode as string;
      const password = Buffer.from(
        `${shortcode}${cfg.passkey as string}${ts}`,
      ).toString('base64');
      const res = await axios.post(
        `${base}/mpesa/stkpush/v1/processrequest`,
        {
          BusinessShortCode: shortcode,
          Password: password,
          Timestamp: ts,
          TransactionType: 'CustomerPayBillOnline',
          Amount: Math.round(dto.amount),
          PartyA: dto.phoneNumber,
          PartyB: shortcode,
          PhoneNumber: dto.phoneNumber,
          CallBackURL: process.env.MPESA_CALLBACK_URL ?? '',
          AccountReference: dto.invoiceId,
          TransactionDesc: 'Fee payment',
        },
        { headers: { Authorization: `Bearer ${token}` }, timeout: 15000 },
      );
      checkoutRequestId =
        (res.data as { CheckoutRequestID?: string }).CheckoutRequestID ?? '';
    } catch (err) {
      this.logger.error(
        `M-Pesa STK push failed for invoice ${dto.invoiceId} (tenant ${t}): ${(err as Error)?.message ?? err}`,
      );
      return failed;
    }
    // Phase 2: persist the pending row. CRITICAL — prompt is live; a persist failure must surface (502) + log, not swallow into a silent `failed` orphan.
    const reference = checkoutRequestId || `mpesa-${nowMs}`;
    try {
      const paymentId = await this.pendingPayment(
        t,
        dto.invoiceId,
        ctx.studentId,
        Math.round(dto.amount), // R48-02: store what is actually charged (the STK push above also rounds) so the mpesa-webhook stored-vs-callback amount check (±0.01) matches on a fractional-balance pay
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
