import { BoardingPlacementListController } from './boarding-placement-list.controller';

jest.mock('./boarding-placement-list.helper', () => ({
  listBoardingPlacements: jest.fn(async () => ({ success: true, data: [] })),
}));

import { listBoardingPlacements } from './boarding-placement-list.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const SCOPE = {
  tenantWide: false,
  organizationIds: ['22222222-2222-4222-8222-222222222222'],
};

describe('BoardingPlacementListController', () => {
  it('lists placements for the caller tenant, actor and scope', async () => {
    const prisma = { tag: 'prisma' };
    const controller = new BoardingPlacementListController(prisma as never);
    const query = { limit: 25 };
    const req = {
      user: { tenant_id: TENANT, sub: ACTOR },
      organizationScope: SCOPE,
    };
    await expect(
      controller.listPlacements(query as never, req as never),
    ).resolves.toEqual({ success: true, data: [] });
    expect(listBoardingPlacements).toHaveBeenCalledWith(
      prisma,
      TENANT,
      ACTOR,
      query,
      SCOPE,
    );
  });
});
