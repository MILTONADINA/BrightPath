import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { FinanceMomoService } from './finance-momo.service';
import { toStripeMinorUnit } from './finance-gateway-invoice.helper';
import { resolveAccessibleStudentIds } from './payments-scope.util';
import { resolveCallerRoles } from './payments-roles.util';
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
 * Backs the portal's `/payments/*` PaymentGateway abstraction (a thin alias over
 * the finance gateway services). Every read/write is tenant-scoped from the
 * caller's JWT (never a client-supplied tenant), a no-tenant caller gets an
 * honest empty/failure result, and parent/student callers are constrained to
 * their own accessible students on the by-reference lookup.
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
   * constrained to their accessible student_ids so they cannot read another
   * family's payment by guessing a reference. Returns null when absent.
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
   * Airtel Money initiation — delegates to the shared, fully-secured
   * FinanceMomoService (invoice-anchored amount, per-charge ownership check,
   * idempotency) and re-shapes its result to the `{ id, transactionId, error }`
   * envelope the portal's AirtelMoneyGateway consumes.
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
   * Live Stripe refund. Resolves the tenant-scoped payment (by our row id or the
   * Stripe PaymentIntent reference), issues the refund against the tenant's own
   * decrypted Stripe secret, and marks the row refunded. A missing payment,
   * unconfigured gateway, or Stripe error returns { success:false } so the portal
   * falls back to its manual refund-request path (never a 500).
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
      select: { id: true, payment_reference: true, currency: true },
    });
    if (!pay) return fail;
    const cfg = await this.gateways.getForCharge(userId, 'stripe');
    if (!cfg || !cfg.is_enabled || !cfg.secret_key) return fail;
    const intentId = dto.payment_intent_id ?? pay.payment_reference;
    if (!intentId) return fail;
    let refundId = '';
    try {
      const params = new URLSearchParams({ payment_intent: intentId });
      if (dto.amount != null) {
        params.set(
          'amount',
          String(toStripeMinorUnit(dto.amount, pay.currency ?? 'USD')),
        );
      }
      const res = await axios.post(
        'https://api.stripe.com/v1/refunds',
        params.toString(),
        {
          headers: {
            Authorization: `Bearer ${cfg.secret_key as string}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          timeout: 15000,
        },
      );
      refundId = (res.data as { id?: string }).id ?? '';
    } catch (err) {
      this.logger.error(
        `Stripe refund failed for payment ${pay.id} (tenant ${t}): ${(err as Error)?.message ?? err}`,
      );
      return fail;
    }
    if (!refundId) return fail;
    // The refund is already issued at Stripe; a status-write failure must not
    // report failure (the portal would double-refund). Log + still succeed.
    try {
      await this.prisma.payments.updateMany({
        where: { id: pay.id, tenant_id: t },
        data: { status: 'refunded', updated_at: new Date() },
      });
    } catch (err) {
      this.logger.error(
        `Stripe refund ${refundId} issued for payment ${pay.id} (tenant ${t}) but the status update failed — reconcile manually: ${(err as Error)?.message ?? err}`,
      );
    }
    return { success: true, refund_id: refundId };
  }
}
