import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { resolveFinanceTenant } from './finance-tenant-context.helper';
import {
  resolveChargeContext,
  isValidMpesaCharge,
  assertCallerLinkedToInvoiceStudent,
  resolveMpesaPaymentStatus,
} from './finance-gateway-invoice.helper';
import {
  mpesaDuplicatePendingResponse,
  releaseInvoicePaymentAttempt,
  reserveInvoicePaymentAttempt,
} from './pending-payment-idempotency.helper';
import {
  MpesaDefinitiveRejectionError,
  MpesaRequestNotSentError,
  raiseMpesaStkPush,
} from './mpesa-stk-push.helper';
import {
  createMpesaInitiationAttempt,
  discardMpesaInitiationAttempt,
  finalizeMpesaInitiationAttempt,
  markMpesaInitiationUnknown,
  type MpesaInitiationAttempt,
} from '../financial/financial-mpesa-initiation.helper';
import {
  admitCollect,
  FinanceProviderGate,
} from './finance-provider-decision-gate.helper';
import { resolveSchoolFeeMerchantBinding as bindMerchant } from './merchant-initiation-binding.guard';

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
    private readonly providerGate?: FinanceProviderGate,
  ) {}

  /**
   * Tenant-scoped M-Pesa STK status. R7-26: a PARENT/STUDENT-only caller is ALSO
   * constrained to their accessible student_ids so they can't read another
   * family's status/receipt/metadata by guessing a CheckoutRequestID. Staff keep
   * the tenant-wide read; receipt_number OR-arm matches legacy swapped rows. */
  async mpesaStatus(
    userId: string,
    checkoutRequestId: string,
    authorizedRoles?: string[],
    trustedTenantId?: string,
  ) {
    const t = await resolveFinanceTenant(this.prisma, userId, trustedTenantId);
    if (!t)
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'No tenant');
    return resolveMpesaPaymentStatus(
      this.prisma,
      userId,
      t,
      checkoutRequestId,
      authorizedRoles,
    );
  }

  async initiateMpesa(
    userId: string,
    dto: { invoiceId: string; phoneNumber: string; amount: number }, // justified: M-Pesa guard requires a validated whole-shilling value.
    nowMs: number,
    authorizedRoles?: string[],
    trustedTenantId?: string,
  ): Promise<MpesaResult> {
    const failed: MpesaResult = {
      paymentId: '',
      checkoutRequestId: '',
      status: 'failed',
    };
    const t = await resolveFinanceTenant(this.prisma, userId, trustedTenantId);
    const cfg =
      trustedTenantId === undefined
        ? await this.gateways.getForCharge(userId, 'mpesa')
        : await this.gateways.getForCharge(userId, 'mpesa', trustedTenantId);
    if (!t || !cfg || !cfg.is_enabled) return failed;
    // M-Pesa settles KES in whole shillings. Reject other denominations and
    // fractional amounts rather than mis-credit or round the approved debt.
    // Anchor the amount to the tenant-scoped invoice balance (block cross-tenant invoices, zero/negative + overcharge beyond what is owed).
    const ctx = await resolveChargeContext(this.prisma, t, dto.invoiceId);
    if (!ctx) return failed;
    // R16-02: block a parent/student paying against / probing another family's invoice (staff pass; non-linked parent -> 403).
    await assertCallerLinkedToInvoiceStudent(
      this.prisma,
      userId,
      t,
      ctx,
      authorizedRoles,
    );
    // INV-AUTHZ-007/INV-SEC-004: only an authorized family may observe whether
    // its requested amount matches this invoice's protected balance/currency.
    if (!isValidMpesaCharge(dto.amount, ctx)) return failed;
    // The guard above proves this transport number is a positive whole, safe
    // KES integer. Do not round it: rounding would conceal a bypassed caller.
    const wholeKesAmount = dto.amount;
    // R77-02 idempotency: short-circuit a double-click/offline-replay to any
    // recent still-pending M-Pesa row using the validated whole-shilling amount.
    const dupResp = await mpesaDuplicatePendingResponse(this.prisma, {
      tenantId: t,
      invoiceId: dto.invoiceId,
      amount: wholeKesAmount,
      nowMs,
    });
    if (dupResp) return dupResp;
    // Feature 73 FR-016/FR-018: exact decision before a NEW provider effect.
    await admitCollect(this.providerGate, t, 'mpesa', ctx.currency, cfg);
    // FR-014: bind to the school leaf's single verified merchant before any effect.
    const merchant = await bindMerchant(this.prisma, {
      tenantId: t,
      organizationId: ctx.organizationId,
      gateway: 'mpesa',
      config: cfg,
    });
    const reservation = await reserveInvoicePaymentAttempt(this.prisma, {
      tenantId: t,
      invoiceId: dto.invoiceId,
      paymentMethod: 'mpesa',
      amount: wholeKesAmount,
      nowMs,
    });
    if (!reservation) return failed;
    // Persist a provisional payment BEFORE the provider effect. If the HTTP
    // response is lost after Daraja accepts, this row remains a durable retry
    // barrier and a reconciliation target instead of permitting a second push.
    let attempt: MpesaInitiationAttempt;
    try {
      attempt = await createMpesaInitiationAttempt(this.prisma, {
        tenantId: t,
        studentId: ctx.studentId,
        organizationId: ctx.organizationId,
        invoiceId: dto.invoiceId,
        userId,
        amount: wholeKesAmount,
        phoneNumber: dto.phoneNumber,
        accountReference: dto.invoiceId,
        transactionDesc: 'Fee payment',
        reservationToken: reservation.token,
        merchant,
      });
    } catch (err) {
      await releaseInvoicePaymentAttempt(this.prisma, reservation, 'mpesa');
      throw err;
    }

    let stkResponse;
    try {
      stkResponse = await raiseMpesaStkPush(cfg, dto, nowMs);
    } catch (err) {
      if (
        err instanceof MpesaRequestNotSentError ||
        err instanceof MpesaDefinitiveRejectionError
      ) {
        this.logger.error(
          `M-Pesa STK push failed for invoice ${dto.invoiceId} (tenant ${t}): ${err.message}`,
        );
        await discardMpesaInitiationAttempt(this.prisma, t, attempt);
        await releaseInvoicePaymentAttempt(this.prisma, reservation, 'mpesa');
        return failed;
      }
      await markMpesaInitiationUnknown(
        this.prisma,
        this.logger,
        t,
        attempt,
        err,
      );
      throw err;
    }

    await finalizeMpesaInitiationAttempt(this.prisma, t, attempt, stkResponse);
    return {
      paymentId: attempt.id,
      checkoutRequestId: stkResponse.CheckoutRequestID,
      status: 'pending',
    };
  }
}
