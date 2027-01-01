import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import type {
  PlatformPaymentScope,
  PlatformSettlementPort,
  PlatformSettlementState,
} from '../platform-payments/platform-payment-contract';
import { applyPaidAttempt } from './platform-payment-settlement.apply';
import {
  appliedState,
  lockPaidAttempt,
  takeProviderReference,
} from './platform-payment-settlement.queries';

/**
 * Puts a platform-paid payment on its subscription invoice (Feature 93 S-3 to
 * S-8). It lives outside `platform-payments` because the settlement it calls
 * also writes school fee tables. Nothing registers it: the platform payment
 * path stays unwired.
 */
@Injectable()
export class PlatformPaymentSettlementBinding implements PlatformSettlementPort {
  private readonly logger = new Logger(PlatformPaymentSettlementBinding.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptionCache: SubscriptionCacheService,
  ) {}

  async settle(scope: PlatformPaymentScope): Promise<PlatformSettlementState> {
    let state: PlatformSettlementState;
    try {
      state = await this.prisma.$transaction(
        (tx) => this.settleOnce(tx, scope),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.report(scope, 'stayed unsettled', error);
      return 'unsettled';
    }
    if (state === 'unsettled') return state;
    try {
      await this.subscriptionCache.invalidateTenantCache(scope.tenantId);
    } catch (error) {
      this.report(scope, 'was settled but its cache was not dropped', error);
    }
    return state;
  }

  /** One transaction: the reference and the money move together or not at all. */
  private async settleOnce(
    tx: Prisma.TransactionClient,
    scope: PlatformPaymentScope,
  ): Promise<PlatformSettlementState> {
    const paid = await lockPaidAttempt(tx, scope);
    if (!paid) return appliedState(tx, scope);
    await takeProviderReference(tx, scope, paid.reference);
    await applyPaidAttempt(tx, scope, paid, new Date());
    const state = await appliedState(tx, scope);
    // The finance function left this row alone: undo the reference too.
    if (state === 'unsettled') throw new Error('platform payment not applied');
    return state;
  }

  private report(scope: PlatformPaymentScope, what: string, error: unknown) {
    const reason = error instanceof Error ? error.message : 'unknown';
    this.logger.error(`platform payment ${scope.paymentId} ${what}: ${reason}`);
  }
}
