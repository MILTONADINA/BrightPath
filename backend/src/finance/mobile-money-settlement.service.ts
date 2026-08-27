import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  MobileMoneySettlementDto,
  MobileMoneySettlementKind,
} from './dto/mobile-money-settlement.dto';
import {
  MobileMoneySettlementState,
  settleFeePaymentInTransaction,
  settleSubscriptionPaymentInTransaction,
} from './mobile-money-settlement.queries';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';

@Injectable()
export class MobileMoneySettlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptionCache?: SubscriptionCacheService,
  ) {}

  async settle(dto: MobileMoneySettlementDto): Promise<{
    state: MobileMoneySettlementState;
  }> {
    const result = await this.prisma.$transaction(
      async (tx) => ({
        state:
          dto.kind === MobileMoneySettlementKind.FEE
            ? await settleFeePaymentInTransaction(tx, dto)
            : await settleSubscriptionPaymentInTransaction(tx, dto),
      }),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    if (
      dto.kind === MobileMoneySettlementKind.SUBSCRIPTION &&
      result.state === 'settled'
    ) {
      await this.subscriptionCache?.invalidateTenantCache(dto.tenant_id);
    }
    return result;
  }
}
