import type { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateOrReject } from 'class-validator';
import {
  MobileMoneySettlementDto,
  MobileMoneySettlementKind,
  MobileMoneySettlementProvider,
} from '../finance/dto/mobile-money-settlement.dto';
import {
  ReconcileStripeSubscriptionDto,
  StripeSubscriptionSourceStatus,
  StripeSubscriptionTargetStatus,
} from '../finance/dto/stripe-settlement.dto';
import { settleSubscriptionPaymentInTransaction } from '../finance/mobile-money-settlement.queries';
import { reconcileStripeSubscriptionInTransaction } from '../finance/stripe-settlement.queries';
import type { PlatformPaymentScope } from '../platform-payments/platform-payment-contract';
import type { PaidAttempt } from './platform-payment-settlement.queries';

/** The adapter refuses any card report that is not `livemode: false`. */
const PLATFORM_CARD_LIVEMODE = false;

/** The exact decimal text of a minor amount; both currencies have two places. */
export function decimalText(minor: string): string {
  const digits = minor.padStart(3, '0');
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

/**
 * Hand a paid attempt to the existing subscription settlement. The input passes
 * that function's own DTO rules, which its HTTP boundary would have applied.
 */
export async function applyPaidAttempt(
  tx: Prisma.TransactionClient,
  scope: PlatformPaymentScope,
  paid: PaidAttempt,
  at: Date,
): Promise<void> {
  const money = {
    tenant_id: scope.tenantId,
    provider_amount: decimalText(paid.amount_minor),
    provider_currency: paid.currency,
  };
  if (paid.provider === 'stripe') {
    const card = plainToInstance(ReconcileStripeSubscriptionDto, {
      ...money,
      payment_reference: paid.reference,
      from_status: StripeSubscriptionSourceStatus.PENDING,
      status: StripeSubscriptionTargetStatus.COMPLETED,
      // The platform holds sandbox custody only.
      provider_livemode: PLATFORM_CARD_LIVEMODE,
      provider_source: 'platform',
    });
    await validateOrReject(card);
    // The platform's own custody, never the school-finance Stripe key (S-9).
    await reconcileStripeSubscriptionInTransaction(
      tx,
      card,
      PLATFORM_CARD_LIVEMODE,
    );
    return;
  }
  const mobile = plainToInstance(MobileMoneySettlementDto, {
    ...money,
    kind: MobileMoneySettlementKind.SUBSCRIPTION,
    provider: MobileMoneySettlementProvider.MPESA,
    payment_id: scope.paymentId,
    provider_reference: paid.reference,
    processed_at: at.toISOString(),
  });
  await validateOrReject(mobile);
  await settleSubscriptionPaymentInTransaction(tx, mobile);
}
