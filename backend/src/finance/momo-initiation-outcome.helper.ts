import type { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { FinanceRelationIntegrityException } from './finance-relation-integrity-preflight.helper';
import {
  releaseInvoicePaymentAttempt,
  type PaymentAttemptReservation,
} from './pending-payment-idempotency.helper';
import {
  momoRequestToPayArgs,
  raiseMomoRequestToPay,
} from './momo-request-to-pay.helper';

interface MomoInitiationOutcomeArgs {
  tenantId: string;
  invoiceId: string;
  paymentId: string;
  gateway: 'mtn' | 'airtel';
  reference: string;
  currency: string;
  config: Record<string, unknown>;
  request: { amount: string; phone: string };
  reservation: PaymentAttemptReservation;
}

/** Send the provider request and durably retire a definitely failed attempt. */
export async function raiseMomoAndRecordOutcome(
  prisma: PrismaService,
  logger: Pick<Logger, 'error'>,
  args: MomoInitiationOutcomeArgs,
): Promise<boolean> {
  try {
    await raiseMomoRequestToPay(
      momoRequestToPayArgs(
        args.config,
        { ...args.request, reference: args.reference },
        args.currency,
      ),
    );
    return true;
  } catch {
    logger.error(
      `${args.gateway} MoMo request-to-pay failed; provider detail suppressed`,
    );
    const retired = await prisma.$transaction(async (tx) => {
      let relationPoisoned = false;
      try {
        await lockAndAssertPaymentRelations(tx, {
          tenantId: args.tenantId,
          paymentId: args.paymentId,
          context: 'Rejected mobile-money initiation payment',
        });
      } catch (relationError) {
        if (!(relationError instanceof FinanceRelationIntegrityException)) {
          throw relationError;
        }
        relationPoisoned = true;
      }
      const live = await tx.payments.findFirst({
        where: {
          id: args.paymentId,
          tenant_id: args.tenantId,
          payment_method: args.gateway,
          payment_reference: args.reference,
          status: 'pending',
          deleted_at: null,
        },
        select: { id: true, metadata: true },
      });
      if (!live) return { count: 0 };
      const metadata =
        live.metadata &&
        typeof live.metadata === 'object' &&
        !Array.isArray(live.metadata)
          ? (live.metadata as Record<string, unknown>)
          : {};
      return tx.payments.updateMany({
        where: {
          id: live.id,
          tenant_id: args.tenantId,
          payment_method: args.gateway,
          payment_reference: args.reference,
          status: 'pending',
          deleted_at: null,
        },
        data: {
          status: 'failed',
          ...(relationPoisoned
            ? {
                metadata: {
                  ...metadata,
                  needs_review: true,
                  review_reason: 'relation_integrity_failure',
                },
              }
            : {}),
        },
      });
    });
    if (retired.count !== 1) {
      throw new DomainException(
        ErrorCode.PAYMENT_GATEWAY_ERROR,
        'Payment outcome could not be recorded. Please contact support before retrying.',
        { paymentId: args.paymentId, invoiceId: args.invoiceId },
      );
    }
    await releaseInvoicePaymentAttempt(prisma, args.reservation, args.gateway);
    return false;
  }
}
