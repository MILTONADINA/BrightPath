import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_CURRENCY } from './currency-default';
import {
  issueStripeRefund,
  recordStripeRefund,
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
    currency: (args.currency ?? DEFAULT_CURRENCY).toUpperCase(),
    actorScope: args.actorScope,
  });
  if (reservation.replayResult) return reservation.replayResult;

  let result: RefundResult;
  try {
    result = await issueStripeRefund({
      secretKey: args.secretKey,
      body: request.body,
      idempotencyKey: request.idempotencyKey,
    });
  } catch (error) {
    args.reportError(
      `Stripe refund outcome is ambiguous for payment ${args.paymentId}: ${(error as Error)?.message ?? error}`,
    );
    return ambiguousStripeRefund(args.operationId);
  }
  try {
    await persistStripeRefundOperationResult(args.prisma, reservation, result);
  } catch (error) {
    args.reportError(
      `Stripe refund outcome is ambiguous for payment ${args.paymentId}: ${(error as Error)?.message ?? error}`,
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
