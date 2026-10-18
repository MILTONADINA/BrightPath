import type { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  markInvoicePaymentAttemptIndeterminate,
  PaymentAttemptReservation,
  releaseInvoicePaymentAttempt,
  stripeDuplicatePendingPaymentRef,
} from './pending-payment-idempotency.helper';
import { createStripePendingPayment } from './stripe-pending-payment.helper';
import { requestStripePaymentIntent } from './stripe-payment-intent-request.helper';

function definitiveStripeRejection(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const value = error as Record<string, unknown>;
  const rawType =
    typeof value.type === 'string'
      ? value.type
      : typeof value.code === 'string'
        ? value.code
        : '';
  const type = rawType.toLowerCase();
  if (
    type === 'stripeinvalidrequesterror' ||
    type === 'invalid_request_error'
  ) {
    return true;
  }
  const response =
    value.response && typeof value.response === 'object'
      ? (value.response as Record<string, unknown>)
      : {};
  const status =
    typeof value.statusCode === 'number'
      ? value.statusCode
      : typeof value.status === 'number'
        ? value.status
        : typeof response.status === 'number'
          ? response.status
          : null;
  return (
    status !== null &&
    status >= 400 &&
    status < 500 &&
    ![408, 409, 429].includes(status)
  );
}

function orphanedIntent(paymentIntentId: string, invoiceId: string): never {
  throw new DomainException(
    ErrorCode.PAYMENT_GATEWAY_ERROR,
    'Payment was initiated but could not be recorded. Please contact support before retrying.',
    { paymentIntentId, invoiceId },
  );
}

/** Dispatch and durably hand off one non-repeatable Stripe reservation. */
export async function initiateReservedStripeIntent(
  deps: {
    prisma: PrismaService;
    logger: Pick<Logger, 'error'>;
  },
  args: {
    reservation: PaymentAttemptReservation;
    secretKey: string;
    invoiceId: string;
    tenantId: string;
    studentId: string;
    organizationId: string | null;
    majorUnit: string;
    minorUnit: number;
    currency: string;
    livemode: boolean;
    nowMs: number;
  },
): Promise<{
  paymentIntentId: string;
  clientSecret: string;
  paymentId: string;
} | null> {
  const reservation = await markInvoicePaymentAttemptIndeterminate(
    deps.prisma,
    args.reservation,
    'stripe',
  );
  let paymentIntentId = '';
  let clientSecret = '';
  try {
    ({ paymentIntentId, clientSecret } = await requestStripePaymentIntent({
      secretKey: args.secretKey,
      reservationToken: reservation.token,
      invoiceId: args.invoiceId,
      currency: args.currency,
      minorUnit: args.minorUnit,
    }));
  } catch (error) {
    deps.logger.error(
      `Stripe PaymentIntent creation failed for invoice ${args.invoiceId} ` +
        `(tenant ${args.tenantId}): ${(error as Error)?.message ?? error}`,
    );
    if (definitiveStripeRejection(error)) {
      await releaseInvoicePaymentAttempt(deps.prisma, reservation, 'stripe');
    }
    return null;
  }

  // A missing id is indeterminate: retain the exact key so a retry reissues
  // the same Stripe operation. A known id is persisted even if its secret is
  // unusable, preventing a second provider generation from being reserved.
  if (!paymentIntentId) return null;
  let paymentId: string;
  try {
    paymentId = await createStripePendingPayment(deps.prisma, {
      tenantId: args.tenantId,
      invoiceId: args.invoiceId,
      studentId: args.studentId,
      organizationId: args.organizationId,
      amount: args.majorUnit,
      reference: paymentIntentId,
      currency: args.currency,
      livemode: args.livemode,
      reservation,
    });
  } catch (error) {
    const duplicate = await stripeDuplicatePendingPaymentRef(deps.prisma, {
      tenantId: args.tenantId,
      invoiceId: args.invoiceId,
      amount: args.majorUnit,
      nowMs: args.nowMs,
    }).catch(() => null);
    if (!duplicate || duplicate.reference !== paymentIntentId) {
      deps.logger.error(
        `Stripe PaymentIntent ${paymentIntentId} exists for invoice ` +
          `${args.invoiceId}, but its pending row was not durable; manual ` +
          `reconciliation is required: ` +
          `${(error as Error)?.message ?? error}`,
      );
      return orphanedIntent(paymentIntentId, args.invoiceId);
    }
    paymentId = duplicate.paymentId;
  }
  if (!clientSecret) return orphanedIntent(paymentIntentId, args.invoiceId);
  return { paymentIntentId, clientSecret, paymentId };
}
