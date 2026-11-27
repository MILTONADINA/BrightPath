import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ApplyStripeFinancialEffectDto,
  ReconcileStripeSubscriptionDto,
  ReserveStripeSubscriptionDto,
} from './dto/stripe-settlement.dto';
import {
  applyStripeFinancialEffectInTransaction,
  reconcileStripeSubscriptionInTransaction,
  reserveStripeSubscriptionInTransaction,
} from './stripe-settlement.queries';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
} as const;

@Injectable()
export class StripeSettlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptionCache?: SubscriptionCacheService,
  ) {}

  reserveSubscription(dto: ReserveStripeSubscriptionDto) {
    return this.prisma.$transaction(
      (tx) => reserveStripeSubscriptionInTransaction(tx, dto),
      SERIALIZABLE,
    );
  }

  async reconcileSubscription(dto: ReconcileStripeSubscriptionDto) {
    const result = await this.prisma.$transaction(
      (tx) => reconcileStripeSubscriptionInTransaction(tx, dto),
      SERIALIZABLE,
    );
    if ('plan_activated' in result && result.plan_activated === true) {
      await this.subscriptionCache?.invalidateTenantCache(dto.tenant_id);
    }
    return result;
  }

  applyFinancialEffect(dto: ApplyStripeFinancialEffectDto) {
    return this.prisma.$transaction(
      (tx) => applyStripeFinancialEffectInTransaction(tx, dto),
      SERIALIZABLE,
    );
  }
}
