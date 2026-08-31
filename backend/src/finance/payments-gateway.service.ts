import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { FinanceMomoService } from './finance-momo.service';
import { refundStatusIsReversed } from './stripe-refund.util';
import { resolveAccessibleStudentIds } from './payments-scope.util';
import { resolvePaymentAuthorizedRoles } from './payments-roles.util';
import { AirtelInitiateDto, StripeRefundDto } from './dto/payments-gateway.dto';
import { findStripeRefundPayment } from './payments-gateway-refund-lookup.helper';
import {
  FAILED_REFUND_RESULT,
  type RefundResult,
} from './stripe-refund-provider.helper';
import { executeStripeRefund } from './stripe-refund-orchestration.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { Prisma } from '@prisma/client';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';
import { DEFAULT_CURRENCY } from './currency-default';
import { resolveFinanceTenant } from './finance-tenant-context.helper';

type PaymentByReference = {
  id: string;
  status: string;
  amount: string;
  currency: string;
  payment_reference: string | null;
  updated_at: string;
} | null;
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

  /**
   * Look up a payment by its gateway payment_reference (e.g. a Stripe
   * PaymentIntent id). Tenant-scoped; a PARENT/STUDENT-only caller is further
   * constrained to their accessible student_ids (no other family). Null if absent.
   */
  async findByReference(
    userId: string,
    reference: string,
    authorizedRoles?: string[],
    trustedTenantId?: string,
  ): Promise<PaymentByReference> {
    const t = await resolveFinanceTenant(this.prisma, userId, trustedTenantId);
    if (!t) return null;
    const pay = await readFinanceCohortSnapshot(
      this.prisma,
      {
        tenantId: t,
        context: 'Gateway payment-reference lookup',
        paymentFilter: Prisma.sql`AND integrity_base_payment.payment_reference = ${reference}`,
      },
      (tx) =>
        tx.payments.findFirst({
          where: {
            tenant_id: t,
            deleted_at: null,
            payment_reference: reference,
          },
          select: {
            id: true,
            status: true,
            amount: true,
            currency: true,
            payment_reference: true,
            updated_at: true,
            student_id: true,
            organization_id: true,
            invoices: { select: { organization_id: true } },
          },
          orderBy: { created_at: 'desc' },
        }),
    );
    if (!pay) return null;
    const organizationId =
      pay.organization_id ?? pay.invoices?.organization_id ?? null;
    const roles = await resolvePaymentAuthorizedRoles(
      this.prisma,
      userId,
      t,
      authorizedRoles,
      organizationId,
    );
    if (roles.length === 0) return null;
    const studentIds = await resolveAccessibleStudentIds(
      this.prisma,
      userId,
      t,
      roles,
    );
    if (studentIds !== null && !studentIds.includes(pay.student_id))
      return null;
    const amountMinor = minorUnitsFromMoney(pay.amount);
    if (amountMinor === null) {
      throw new ConflictException('Payment contains malformed stored money');
    }
    return {
      id: pay.id,
      status: pay.status,
      amount: fixedMoneyFromMinorUnits(amountMinor),
      currency: (pay.currency ?? DEFAULT_CURRENCY).toUpperCase(),
      payment_reference: pay.payment_reference,
      updated_at: pay.updated_at.toISOString(),
    };
  }

  /** Delegate the secured Airtel flow and preserve the portal envelope. */
  async airtelInitiate(
    userId: string,
    dto: AirtelInitiateDto,
    authorizedRoles?: string[],
    trustedTenantId?: string,
  ): Promise<AirtelResult> {
    const request = {
      invoiceId: dto.invoiceId,
      phone: dto.phoneNumber,
      amount: dto.amount,
      reference: dto.reference,
    };
    const r =
      trustedTenantId === undefined
        ? await this.momo.initiate(userId, 'airtel', request, authorizedRoles)
        : await this.momo.initiate(
            userId,
            'airtel',
            request,
            authorizedRoles,
            trustedTenantId,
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
    actorScope?: ActorOrganizationScope,
    trustedTenantId?: string,
  ): Promise<RefundResult> {
    const fail = FAILED_REFUND_RESULT;
    // A caller-supplied logical operation id is the only way to distinguish a
    // retry from a separate equal-amount partial refund. Fail closed rather
    // than let either case move the wrong amount of money.
    if (!operationId?.trim()) return fail;
    const t = await resolveFinanceTenant(this.prisma, userId, trustedTenantId);
    if (!t) return fail;
    const pay = await findStripeRefundPayment(this.prisma, t, dto, actorScope);
    if (!pay) return fail;
    // A sequential double-submit against an already-reversed payment must be a
    // safe no-op, never a second disbursement.
    if (refundStatusIsReversed(pay.status)) return fail;
    const cfg = await this.gateways.getForCharge(userId, 'stripe', t);
    if (!cfg || !cfg.is_enabled || !cfg.secret_key) return fail;
    const intentId = dto.payment_intent_id ?? pay.payment_reference;
    if (!intentId) return fail;
    return executeStripeRefund({
      prisma: this.prisma,
      tenantId: t,
      paymentId: pay.id,
      paymentIntentId: intentId,
      currency: pay.currency,
      amount: dto.amount,
      operationId,
      secretKey: cfg.secret_key as string,
      actorScope,
      reportError: (message) => this.logger.error(message),
    });
  }
}
