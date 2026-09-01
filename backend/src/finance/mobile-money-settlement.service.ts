import { BadRequestException, Injectable } from '@nestjs/common';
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
import {
  isSupportedCurrencyCode,
  normalizeCurrencyCode,
} from '../common/iso-currency';

@Injectable()
export class MobileMoneySettlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptionCache?: SubscriptionCacheService,
  ) {}

  async settle(dto: MobileMoneySettlementDto): Promise<{
    state: MobileMoneySettlementState;
  }> {
    // DTO validation runs at the HTTP boundary, but this service is also
    // invoked by cleanup/replay code and tests.  Keep the authoritative writer
    // closed to unsupported or non-canonical denominations in every path.
    const currency = normalizeCurrencyCode(dto.provider_currency);
    if (
      currency !== dto.provider_currency ||
      !isSupportedCurrencyCode(currency)
    ) {
      throw new BadRequestException(
        'provider_currency must be a supported canonical ISO 4217 code',
      );
    }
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
