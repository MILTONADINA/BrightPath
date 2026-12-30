import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireExplicitCurrency } from './currency-default';
import {
  INDETERMINATE_PROVIDER_STATUS,
  recordStripeRefund,
  stripeRefundAdapter,
  type RefundProviderAdapter,
  type RefundResult,
} from './stripe-refund-provider.helper';
import {
  ambiguousStripeRefund,
  persistStripeRefundOperationResult,
  reserveStripeRefundOperation,
} from './stripe-refund-reservation.helper';
import { buildStripeRefundRequest } from './stripe-refund.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  admitPaymentEffect,
  type FinanceProviderGate,
} from './finance-provider-decision-gate.helper';

export async function executeStripeRefund(args: {
  prisma: PrismaService;
  tenantId: string;
  paymentId: string;
  paymentIntentId: string;
  currency: string | null;
  amount?: string;
  operationId: string;
  secretKey: string;
  actorScope?: ActorOrganizationScope;
  reportError: (message: string) => void;
  /** Provider boundary; defaults to Stripe with `secretKey`. Sandboxes inject one. */
  provider?: RefundProviderAdapter;
  /** Feature 73 FR-018: a refund is its own provider operation. */
  providerGate?: FinanceProviderGate;
  /** Decrypted gateway config the refund would use (binding facts only). */
  gatewayConfig?: Record<string, unknown>;
}): Promise<RefundResult> {
  const request = buildStripeRefundRequest(
    args.paymentId,
    args.paymentIntentId,
    args.amount,
    args.currency,
    args.operationId,
  );
  if (!request) {
    throw new BadRequestException(
      `Refund amount cannot be represented exactly in ${args.currency ?? 'the payment currency'}`,
    );
  }
  // A refund needs its own exact decision (never implied by a collection
  // decision). Gated before the durable reservation so a denied refund leaves
  // no pending operation; the signed charge.refunded webhook and payment
  // reads stay ungated reconciliation (US-73.6).
  // OPEN QUESTION (US-73.6): an idempotent replay of an operation reserved
  // before this gate is also refused here instead of returning its stored
  // result, because the replay check lives inside the reservation write.
  await admitPaymentEffect(args.providerGate, {
    tenantId: args.tenantId,
    rail: 'stripe',
    operation: 'refund',
    currency: args.currency,
    config: args.gatewayConfig,
  });
  const requestedAmount =
    args.amount == null
      ? undefined
      : new Prisma.Decimal(args.amount).toFixed(2);
  const reservation = await reserveStripeRefundOperation(args.prisma, {
    tenantId: args.tenantId,
    paymentId: args.paymentId,
    paymentIntentId: args.paymentIntentId,
    operationId: args.operationId,
    requestedAmount,
    currency: requireExplicitCurrency(args.currency, 'payment'),
    actorScope: args.actorScope,
  });
  // A replay never re-POSTs. A reservation with no recorded provider result
  // replays as indeterminate (it may have reached the provider and lost the
  // response); its reserved amount keeps holding headroom exactly once.
  // classifyRefundOutcome() names that state 'indeterminate'.
  if (reservation.replayResult) return reservation.replayResult;

  const provider = args.provider ?? stripeRefundAdapter(args.secretKey);
  let result: RefundResult;
  try {
    result = await provider.issue({
      body: request.body,
      idempotencyKey: request.idempotencyKey,
    });
  } catch (error) {
    // Timeout, transport failure or provider error response: INDETERMINATE.
    // Not failed (that would release headroom the provider may have consumed)
    // and not succeeded (no refund is known). The reservation stays as written,
    // without a provider result, so the headroom is neither released nor
    // reserved a second time by a retry of the same operation.
    args.reportError(
      `Stripe refund outcome is indeterminate for payment ${args.paymentId}: ${(error as Error)?.message ?? error}`,
    );
    await recordIndeterminate(args, request.idempotencyKey, requestedAmount);
    return ambiguousStripeRefund(args.operationId);
  }
  try {
    await persistStripeRefundOperationResult(args.prisma, reservation, result);
  } catch (error) {
    args.reportError(
      `Stripe refund outcome is indeterminate for payment ${args.paymentId}: ${(error as Error)?.message ?? error}`,
    );
    return ambiguousStripeRefund(args.operationId);
  }
  if (result.refund_id) {
    try {
      await recordStripeRefund(args.prisma, {
        tenantId: args.tenantId,
        paymentId: args.paymentId,
        idempotencyKey: request.idempotencyKey,
        providerRefundId: result.refund_id,
        providerStatus: result.status,
        failureReason: result.failure_reason,
        requestedAmount,
      });
    } catch (error) {
      // The operation row is the durable retry decision. Metadata is
      // supplementary; the signed webhook remains the sole ledger writer.
      args.reportError(
        `Stripe refund metadata could not be recorded for ${args.paymentId}: ${(error as Error)?.message ?? error}`,
      );
    }
  }
  return result;
}

/**
 * Supplementary, explicit marker of an indeterminate attempt on the payment
 * (FR-020). It names the state for reconciliation and support; it is not a
 * ledger fact, it never changes headroom (the reservation does) and a failure
 * to write it is reported, never turned into a refund failure.
 */
async function recordIndeterminate(
  args: {
    prisma: PrismaService;
    tenantId: string;
    paymentId: string;
    reportError: (message: string) => void;
  },
  idempotencyKey: string,
  requestedAmount: string | undefined,
): Promise<void> {
  try {
    await recordStripeRefund(args.prisma, {
      tenantId: args.tenantId,
      paymentId: args.paymentId,
      idempotencyKey,
      providerRefundId: null,
      providerStatus: INDETERMINATE_PROVIDER_STATUS,
      failureReason:
        'Provider outcome unknown after timeout or transport error',
      requestedAmount,
    });
  } catch (error) {
    args.reportError(
      `Indeterminate Stripe refund marker could not be recorded for ${args.paymentId}: ${(error as Error)?.message ?? error}`,
    );
  }
}
