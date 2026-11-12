import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import {
  resolveChargeContext,
  isValidChargeAmount,
  assertCallerLinkedToInvoiceStudent,
} from './finance-gateway-invoice.helper';
import {
  findRecentPendingPayment,
  releaseInvoicePaymentAttempt,
  reserveInvoicePaymentAttempt,
} from './pending-payment-idempotency.helper';
import * as momo from './momo-request-to-pay.helper';
import { createMomoPendingPayment } from './momo-pending-payment.helper';
import { raiseMomoAndRecordOutcome } from './momo-initiation-outcome.helper';
import { resolveFinanceTenant } from './finance-tenant-context.helper';
import { resolveSchoolFeeMerchantBinding as bindMerchant } from './merchant-initiation-binding.guard';

type MoMoResult = {
  success: boolean;
  transaction_id?: string;
  paymentId?: string;
  error_message?: string;
  status: 'pending' | 'completed' | 'failed';
};

/** Tenant-scoped MTN/Airtel request-to-pay orchestration. */
@Injectable()
export class FinanceMomoService {
  private readonly logger = new Logger(FinanceMomoService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateways: FinanceGatewaySettingsService,
  ) {}

  async initiate(
    userId: string,
    gateway: 'mtn' | 'airtel',
    dto: {
      invoiceId: string;
      phone: string;
      amount: string;
      reference?: string;
    },
    authorizedRoles?: string[],
    trustedTenantId?: string,
  ): Promise<MoMoResult> {
    const t = await resolveFinanceTenant(this.prisma, userId, trustedTenantId);
    const cfg =
      trustedTenantId === undefined
        ? await this.gateways.getForCharge(userId, gateway)
        : await this.gateways.getForCharge(userId, gateway, trustedTenantId);
    if (!cfg || !cfg.is_enabled || !cfg.collection_url) {
      return {
        success: false,
        status: 'failed',
        error_message: 'Gateway not configured',
      };
    }
    // Anchor the charged amount to the tenant-scoped invoice balance — never
    // trust the client-supplied amount. Blocks cross-tenant invoices, zero/
    // negative amounts, and overcharging beyond what is owed.
    if (!t) {
      return { success: false, status: 'failed', error_message: 'No tenant' };
    }
    const ctx = await resolveChargeContext(this.prisma, t, dto.invoiceId);
    if (!ctx) {
      return {
        success: false,
        status: 'failed',
        error_message: 'Invalid amount',
      };
    }
    // R16-02: a PARENT/STUDENT-only caller must be LINKED to the invoice's
    // student (derived, never client-supplied) — otherwise a parent could
    // request-to-pay against / probe another family's same-tenant invoice. Staff
    // pass through; a non-linked parent gets a 403 (ForbiddenException).
    await assertCallerLinkedToInvoiceStudent(
      this.prisma,
      userId,
      t,
      ctx,
      authorizedRoles,
    );
    // Do not expose protected balance/currency validity until the caller's
    // relationship to the invoice student is established.
    if (!isValidChargeAmount(dto.amount, ctx.balance)) {
      return {
        success: false,
        status: 'failed',
        error_message: 'Invalid amount',
      };
    }
    // R77-02 idempotency: a double-click / offline-replay must NOT POST a 2nd
    // request-to-pay (2nd prompt + over-collection) or write a 2nd pending row.
    // BEFORE the POST, short-circuit to any recent still-pending row for this
    // (tenant, invoice, amount, gateway), echoing its reference back so the
    // client keeps polling the original request-to-pay.
    const currency = momo.resolveMomoSettlementCurrency(cfg, ctx.currency);
    if (!currency) return momo.invalidMomoCurrencyResult();
    if (!momo.isValidMomoSettlementAmount(gateway, currency, dto.amount)) {
      return momo.invalidMomoSettlementAmountResult();
    }
    const dup = await findRecentPendingPayment(this.prisma, {
      tenantId: t,
      invoiceId: dto.invoiceId,
      amount: dto.amount,
      paymentMethod: gateway,
      nowMs: Date.now(),
    });
    if (dup) {
      if (!momo.matchesMomoCurrency(dup.currency, currency))
        return momo.invalidMomoCurrencyResult();
      return {
        success: true,
        status: 'pending',
        transaction_id: dup.payment_reference ?? dup.id,
        paymentId: dup.id,
      };
    }
    // FR-014: bind to the school leaf's single verified merchant before any effect.
    const merchant = await bindMerchant(this.prisma, { tenantId: t, organizationId: ctx.organizationId, gateway, config: cfg });
    const reservation = await reserveInvoicePaymentAttempt(this.prisma, {
      tenantId: t,
      invoiceId: dto.invoiceId,
      paymentMethod: gateway,
      amount: dto.amount,
      nowMs: Date.now(),
    });
    if (!reservation) {
      return {
        success: false,
        status: 'failed',
        error_message: 'Payment already pending for invoice',
      };
    }
    // The provider reference is server-owned and the reconcilable payment row
    // exists before any external effect. A fast callback therefore always has
    // a provider-qualified durable target, and a caller-controlled value can
    // never select another ledger row.
    const reference = randomUUID();
    let paymentId: string;
    try {
      paymentId = await createMomoPendingPayment(this.prisma, {
        tenantId: t,
        invoiceId: dto.invoiceId,
        studentId: ctx.studentId,
        organizationId: ctx.organizationId,
        payerUserId: userId,
        phone: dto.phone,
        amount: dto.amount,
        currency,
        gateway,
        reference,
        reservationToken: reservation.token,
        merchant,
      });
    } catch {
      await releaseInvoicePaymentAttempt(this.prisma, reservation, gateway);
      throw new DomainException(
        ErrorCode.PAYMENT_GATEWAY_ERROR,
        'Payment could not be prepared. No provider request was sent.',
        { invoiceId: dto.invoiceId },
      );
    }

    const raised = await raiseMomoAndRecordOutcome(this.prisma, this.logger, {
      tenantId: t,
      invoiceId: dto.invoiceId,
      paymentId,
      gateway,
      reference,
      currency,
      config: cfg,
      request: dto,
      reservation,
    });
    if (!raised) {
      return {
        success: false,
        status: 'failed',
        error_message: 'Initiation failed',
      };
    }
    return {
      success: true,
      status: 'pending',
      transaction_id: reference,
      paymentId,
    };
  }
}
