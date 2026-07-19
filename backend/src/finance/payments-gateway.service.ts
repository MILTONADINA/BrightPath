import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { FinanceMomoService } from './finance-momo.service';
import { buildStripeRefundRequest, refundStatusIsReversed } from './stripe-refund.util';
import { resolveAccessibleStudentIds } from './payments-scope.util';
import { resolveCallerRoles } from './payments-roles.util';
import { applyRefundToLedger } from './refund-invoice-reversal.helper';
import { AirtelInitiateDto, StripeRefundDto } from './dto/payments-gateway.dto';

type PaymentByReference = {
  id: string;
  status: string;
  amount: number;
  payment_reference: string | null;
  updated_at: string;
} | null;
type RefundResult = { success: boolean; refund_id: string };
type AirtelResult = { id: string; transactionId?: string; error?: string };

/**
 * Backs the portal's `/payments/*` PaymentGateway abstraction. Every read/write
 * is tenant-scoped from the caller's JWT (never a client-supplied tenant); a
 * no-tenant caller gets an honest empty/failure; parent/student callers are
 * constrained to their accessible students on the by-reference lookup.
 */
@Injectable()
export class PaymentsGatewayService {
  private readonly logger = new Logger(PaymentsGatewayService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateways: FinanceGatewaySettingsService,
    private readonly momo: FinanceMomoService,
  ) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * Look up a payment by its gateway payment_reference (e.g. a Stripe
   * PaymentIntent id). Tenant-scoped; a PARENT/STUDENT-only caller is further
   * constrained to their accessible student_ids (no other family). Null if absent.
   */
  async findByReference(
    userId: string,
    reference: string,
    userRoles: string[] = [],
  ): Promise<PaymentByReference> {
    const t = await this.tenant(userId);
    if (!t) return null;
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
    if (studentIds !== null && studentIds.length === 0) return null;
    const pay = await this.prisma.payments.findFirst({
      where: {
        tenant_id: t,
        deleted_at: null,
        payment_reference: reference,
        ...(studentIds !== null ? { student_id: { in: studentIds } } : {}),
      },
      select: {
        id: true,
        status: true,
        amount: true,
        payment_reference: true,
        updated_at: true,
      },
      orderBy: { created_at: 'desc' },
    });
    if (!pay) return null;
    return {
      id: pay.id,
      status: pay.status,
      amount: Number(pay.amount),
      payment_reference: pay.payment_reference,
      updated_at: pay.updated_at.toISOString(),
    };
  }

  /**
   * Airtel Money initiation — delegates to the fully-secured FinanceMomoService
   * (invoice-anchored amount, per-charge ownership, idempotency) and re-shapes
   * its result to the `{ id, transactionId, error }` envelope the portal wants.
   */
  async airtelInitiate(
    userId: string,
    dto: AirtelInitiateDto,
  ): Promise<AirtelResult> {
    const r = await this.momo.initiate(userId, 'airtel', {
      invoiceId: dto.invoiceId,
      phone: dto.phoneNumber,
      amount: dto.amount,
      reference: dto.reference,
    });
    return {
      id: r.paymentId ?? '',
      transactionId: r.transaction_id,
      error: r.success ? undefined : r.error_message,
    };
  }

  /**
   * Live Stripe refund. Resolves the tenant-scoped payment (row id or Stripe
   * PaymentIntent ref), issues the refund on the tenant's decrypted secret, then
   * reverses the invoice ledger. A missing payment/gateway/Stripe error returns
   * { success:false } so the portal falls back to its manual path (never a 500).
   */
  async stripeRefund(
    userId: string,
    dto: StripeRefundDto,
  ): Promise<RefundResult> {
    const fail: RefundResult = { success: false, refund_id: '' };
    const t = await this.tenant(userId);
    if (!t) return fail;
    const pay = await this.prisma.payments.findFirst({
      where: {
        tenant_id: t,
        deleted_at: null,
        OR: [
          { id: dto.transactionId },
          ...(dto.payment_intent_id
            ? [{ payment_reference: dto.payment_intent_id }]
            : []),
        ],
      },
      select: {
        id: true,
        payment_reference: true,
        currency: true,
        amount: true,
        invoice_id: true,
        status: true,
      },
    });
    if (!pay) return fail;
    // A sequential double-submit against an already-reversed payment must be a
    // safe no-op, never a second disbursement.
    if (refundStatusIsReversed(pay.status)) return fail;
    const cfg = await this.gateways.getForCharge(userId, 'stripe');
    if (!cfg || !cfg.is_enabled || !cfg.secret_key) return fail;
    const intentId = dto.payment_intent_id ?? pay.payment_reference;
    if (!intentId) return fail;
    let refundId = '';
    try {
      const { body, idempotencyKey } = buildStripeRefundRequest(
        pay.id,
        intentId,
        dto.amount,
        pay.currency,
      );
      const res = await axios.post('https://api.stripe.com/v1/refunds', body, {
        headers: {
          Authorization: `Bearer ${cfg.secret_key as string}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          'Idempotency-Key': idempotencyKey,
        },
        timeout: 15000,
      });
      refundId = (res.data as { id?: string }).id ?? '';
    } catch (err) {
      this.logger.error(
        `Stripe refund failed for payment ${pay.id} (tenant ${t}): ${(err as Error)?.message ?? err}`,
      );
      return fail;
    }
    if (!refundId) return fail;
    // Refund already issued at Stripe: reverse the invoice ledger + flip the
    // payment atomically, but log-and-succeed on failure (never double-refund).
    try {
      await applyRefundToLedger(
        this.prisma,
        t,
        pay.id,
        pay.invoice_id,
        Number(dto.amount ?? pay.amount ?? 0),
      );
    } catch (err) {
      this.logger.error(
        `Stripe refund ${refundId} issued for payment ${pay.id} (tenant ${t}) but the ledger reversal failed — reconcile manually: ${(err as Error)?.message ?? err}`,
      );
    }
    return { success: true, refund_id: refundId };
  }
}
