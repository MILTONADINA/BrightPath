import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { FinanceMomoService } from './finance-momo.service';
import {
  buildStripeRefundRequest,
  refundStatusIsReversed,
} from './stripe-refund.util';
import { resolveAccessibleStudentIds } from './payments-scope.util';
import { resolvePaymentAuthorizedRoles } from './payments-roles.util';
import { AirtelInitiateDto, StripeRefundDto } from './dto/payments-gateway.dto';
import { findStripeRefundPayment } from './payments-gateway-refund-lookup.helper';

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
    authorizedRoles?: string[],
  ): Promise<PaymentByReference> {
    const t = await this.tenant(userId);
    if (!t) return null;
    const roles = await resolvePaymentAuthorizedRoles(
      this.prisma,
      userId,
      t,
      authorizedRoles,
    );
    if (roles.length === 0) return null;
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
    authorizedRoles?: string[],
  ): Promise<AirtelResult> {
    const r = await this.momo.initiate(
      userId,
      'airtel',
      {
        invoiceId: dto.invoiceId,
        phone: dto.phoneNumber,
        amount: dto.amount,
        reference: dto.reference,
      },
      authorizedRoles,
    );
    return {
      id: r.paymentId ?? '',
      transactionId: r.transaction_id,
      error: r.success ? undefined : r.error_message,
    };
  }

  /**
   * Live Stripe refund. Resolves the tenant-scoped payment (row id or Stripe
   * PaymentIntent ref) and issues the refund on the tenant's decrypted secret.
   * The signed charge.refunded webhook is the sole ledger writer: it tracks
   * Stripe's cumulative refunded amount, reverses only the new delta, and keeps
   * a partial payment completed until the full capture has been refunded.
   * A missing payment/gateway/Stripe error returns { success:false } so the
   * portal falls back to its manual path (never a 500).
   */
  async stripeRefund(
    userId: string,
    dto: StripeRefundDto,
    operationId?: string,
  ): Promise<RefundResult> {
    const fail: RefundResult = { success: false, refund_id: '' };
    // A caller-supplied logical operation id is the only way to distinguish a
    // retry from a separate equal-amount partial refund. Fail closed rather
    // than let either case move the wrong amount of money.
    if (!operationId?.trim()) return fail;
    const t = await this.tenant(userId);
    if (!t) return fail;
    const pay = await findStripeRefundPayment(this.prisma, t, dto);
    if (!pay) return fail;
    // A sequential double-submit against an already-reversed payment must be a
    // safe no-op, never a second disbursement.
    if (refundStatusIsReversed(pay.status)) return fail;
    const cfg = await this.gateways.getForCharge(userId, 'stripe');
    if (!cfg || !cfg.is_enabled || !cfg.secret_key) return fail;
    const intentId = dto.payment_intent_id ?? pay.payment_reference;
    if (!intentId) return fail;
    const refundRequest = buildStripeRefundRequest(
      pay.id,
      intentId,
      dto.amount,
      pay.currency,
      operationId,
    );
    if (!refundRequest) {
      throw new BadRequestException(
        `Refund amount cannot be represented exactly in ${pay.currency ?? 'the payment currency'}`,
      );
    }
    let refundId = '';
    try {
      const res = await axios.post(
        'https://api.stripe.com/v1/refunds',
        refundRequest.body,
        {
          headers: {
            Authorization: `Bearer ${cfg.secret_key as string}`,
            'Content-Type': 'application/x-www-form-urlencoded',
            'Idempotency-Key': refundRequest.idempotencyKey,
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
    // Do NOT mutate the local ledger here. A partial refund must leave the row
    // `completed` so charge.refunded can match it and book its cumulative delta.
    // The old eager write set every partial to terminal `refunded`; the webhook
    // then matched no row, later partials dead-ended, and completed-payment
    // reports dropped the whole capture instead of only the refunded portion.
    return { success: true, refund_id: refundId };
  }
}
