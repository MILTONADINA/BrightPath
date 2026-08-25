import { validate } from 'class-validator';
import {
  MobileMoneySettlementDto,
  MobileMoneySettlementKind,
} from './mobile-money-settlement.dto';

function dto(overrides: Partial<MobileMoneySettlementDto> = {}) {
  return Object.assign(new MobileMoneySettlementDto(), {
    kind: MobileMoneySettlementKind.FEE,
    payment_id: '11111111-1111-4111-8111-111111111111',
    tenant_id: '22222222-2222-4222-8222-222222222222',
    processed_at: '2026-08-24T20:00:00.000Z',
    metadata: { provider: 'airtel' },
    ...overrides,
  });
}

describe('MobileMoneySettlementDto', () => {
  it('accepts one validated fee settlement contract', async () => {
    expect(await validate(dto())).toHaveLength(0);
  });

  it('allows subscription settlement without fee metadata', async () => {
    expect(
      await validate(
        dto({
          kind: MobileMoneySettlementKind.SUBSCRIPTION,
          metadata: undefined,
        }),
      ),
    ).toHaveLength(0);
  });

  it.each([
    { payment_id: 'not-a-uuid' },
    { tenant_id: 'not-a-uuid' },
    { processed_at: 'next Tuesday' },
    { kind: 'other' as MobileMoneySettlementKind },
    { metadata: 'not-json-object' as unknown as Record<string, unknown> },
  ])('rejects malformed machine input %#', async (override) => {
    expect(await validate(dto(override))).not.toHaveLength(0);
  });
});
