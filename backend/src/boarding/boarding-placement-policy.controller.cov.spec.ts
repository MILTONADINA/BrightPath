import { BoardingPlacementPolicyController } from './boarding-placement-policy.controller';

jest.mock('./boarding-placement-policy.helper', () => ({
  configurePlacementPolicy: jest.fn(async () => ({ version: 3 })),
}));

import { configurePlacementPolicy } from './boarding-placement-policy.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const ORG = '22222222-2222-4222-8222-222222222222';
const SCOPE = { tenantWide: false, organizationIds: [ORG] };

describe('BoardingPlacementPolicyController', () => {
  it('configures a placement policy for the school on the body', async () => {
    const prisma = { tag: 'prisma' };
    const controller = new BoardingPlacementPolicyController(prisma as never);
    const data = { organization_id: ORG, intent_id: 'idem-test-1' };
    const req = {
      user: { tenant_id: TENANT, sub: ACTOR },
      organizationScope: SCOPE,
    };
    await expect(
      controller.configurePolicy(data as never, req as never),
    ).resolves.toEqual({ version: 3 });
    expect(configurePlacementPolicy).toHaveBeenCalledWith(
      prisma,
      TENANT,
      ORG,
      ACTOR,
      data,
      SCOPE,
    );
  });
});
