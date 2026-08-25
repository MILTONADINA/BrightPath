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

@Injectable()
export class MobileMoneySettlementService {
  constructor(private readonly prisma: PrismaService) {}

  settle(dto: MobileMoneySettlementDto): Promise<{
    state: MobileMoneySettlementState;
  }> {
    return this.prisma.$transaction(
      async (tx) => ({
        state:
          dto.kind === MobileMoneySettlementKind.FEE
            ? await settleFeePaymentInTransaction(tx, dto)
            : await settleSubscriptionPaymentInTransaction(tx, dto),
      }),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
