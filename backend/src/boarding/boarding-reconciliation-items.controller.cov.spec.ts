import { BoardingReconciliationItemsController } from './boarding-reconciliation-items.controller';

jest.mock('./boarding-reconciliation-items.helper', () => ({
  listReconciliationItems: jest.fn(async () => ({ success: true, data: [] })),
}));
jest.mock('./boarding-reconciliation-resolve.helper', () => ({
  resolveReconciliationItem: jest.fn(async () => ({ id: 'fact-1' })),
}));

import { listReconciliationItems } from './boarding-reconciliation-items.helper';
import { resolveReconciliationItem } from './boarding-reconciliation-resolve.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const SCOPE = {
  tenantWide: false,
  organizationIds: ['22222222-2222-4222-8222-222222222222'],
};

describe('BoardingReconciliationItemsController', () => {
  const prisma = { tag: 'prisma' };
  const controller = new BoardingReconciliationItemsController(prisma as never);
  const req = {
    user: { tenant_id: TENANT, sub: ACTOR },
    organizationScope: SCOPE,
  };

  it('lists items for the caller tenant, actor and school scope', async () => {
    const query = { limit: 10 };
    await expect(
      controller.listItems(query as never, req as never),
    ).resolves.toEqual({ success: true, data: [] });
    expect(listReconciliationItems).toHaveBeenCalledWith(
      prisma,
      TENANT,
      ACTOR,
      query,
      SCOPE,
    );
  });

  it('resolves one item with the route id and body', async () => {
    const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
    const body = {
      resolution: 'CONFIRMED_PRESENT',
      reason: 'seen',
      base_version: 0,
      intent_id: 'idem-test-1',
    };
    await expect(
      controller.resolveItem(id, body as never, req as never),
    ).resolves.toEqual({ id: 'fact-1' });
    expect(resolveReconciliationItem).toHaveBeenCalledWith(
      prisma,
      TENANT,
      ACTOR,
      id,
      body,
      SCOPE,
    );
  });
});
