import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  MobileMoneySettlementDto,
  MobileMoneySettlementKind,
} from './dto/mobile-money-settlement.dto';
import { MobileMoneySettlementService } from './mobile-money-settlement.service';

describe('MobileMoneySettlementService', () => {
  it('runs the applied-schema writer in one serializable transaction', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]) };
    const prisma = {
      $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
    } as unknown as PrismaService;
    const service = new MobileMoneySettlementService(prisma);
    const request = Object.assign(new MobileMoneySettlementDto(), {
      kind: MobileMoneySettlementKind.FEE,
      payment_id: '11111111-1111-4111-8111-111111111111',
      tenant_id: '22222222-2222-4222-8222-222222222222',
      processed_at: '2026-08-24T20:00:00.000Z',
      provider_amount: '125.00',
      provider_currency: 'KES',
      metadata: {},
    });

    await expect(service.settle(request)).resolves.toEqual({
      state: 'unchanged',
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });
});
