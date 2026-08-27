import { MobileMoneySettlementKind } from './dto/mobile-money-settlement.dto';
import { MobileMoneySettlementController } from './mobile-money-settlement.controller';

describe('MobileMoneySettlementController', () => {
  it('routes the one validated DTO to the canonical settlement service', async () => {
    const request = {
      kind: MobileMoneySettlementKind.SUBSCRIPTION,
      payment_id: '11111111-1111-4111-8111-111111111111',
      tenant_id: '22222222-2222-4222-8222-222222222222',
      processed_at: '2026-08-24T20:00:00.000Z',
      provider_amount: '100.00',
      provider_currency: 'USD',
    };
    const service = {
      settle: jest.fn().mockResolvedValue({ state: 'settled' }),
    };
    const controller = new MobileMoneySettlementController(service as any);
    await expect(controller.settle(request)).resolves.toEqual({
      state: 'settled',
    });
    expect(service.settle).toHaveBeenCalledWith(request);
  });
});
