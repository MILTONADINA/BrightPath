jest.mock('./provider-money-messages-identity.helper', () => {
  const actual = jest.requireActual(
    './provider-money-messages-identity.helper',
  );
  return { ...actual, assertCapabilityInSchool: jest.fn() };
});
import { ProviderOperationsReadService } from './provider-operations-read.service';

const actor = {
  tenantId: 'tenant-1',
  scope: { tenantWide: true, organizationIds: [] },
};
const intent = {
  id: 'i1',
  intent_id: 'idem-test-1',
  operation: 'PAYOUT',
  organization_id: 'sch',
  state: 'REQUESTED',
  amount_minor: 10n,
  currency: 'KES',
  created_at: new Date('2026-01-01T00:00:00.000Z'),
  updated_at: new Date('2026-01-02T00:00:00.000Z'),
};

describe('provider operation list page', () => {
  it('returns the next cursor when another row remains', async () => {
    const second = { ...intent, id: 'i2' };
    const prisma = {
      operation_intents: {
        findMany: jest.fn().mockResolvedValue([intent, second]),
      },
      operation_effects: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'e1', intent_ref: 'i1', provider_ref: 'pref' },
          ]),
      },
    };
    const svc = new ProviderOperationsReadService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const page = await svc.list(
      actor as never,
      { organization_id: 'sch', limit: 1, cursor: 'i0' } as never,
    );
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({
      id: 'i1',
      effect_id: 'e1',
      provider_reference: 'pref',
    });
    expect(page.next_cursor).toBe('i1');
    expect(prisma.operation_intents.findMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: 'tenant-1', organization_id: 'sch' },
      cursor: { id: 'i0' },
      skip: 1,
      take: 2,
    });
  });
});
