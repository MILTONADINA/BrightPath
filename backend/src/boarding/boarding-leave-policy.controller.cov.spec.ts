import { BoardingLeavePolicyController } from './boarding-leave-policy.controller';

jest.mock('./boarding-leave-policy-publish.helper', () => ({
  configureLeavePolicy: jest.fn(async () => ({ version: 2 })),
}));

import { configureLeavePolicy } from './boarding-leave-policy-publish.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const ORG = '22222222-2222-4222-8222-222222222222';
const SCOPE = { tenantWide: false, organizationIds: [ORG] };

describe('BoardingLeavePolicyController', () => {
  it('publishes a leave policy for the school on the body', async () => {
    const prisma = { tag: 'prisma' };
    const controller = new BoardingLeavePolicyController(prisma as never);
    const data = { organization_id: ORG, intent_id: 'idem-test-1' };
    const req = {
      user: { tenant_id: TENANT, sub: ACTOR },
      organizationScope: SCOPE,
    };
    await expect(
      controller.publishLeavePolicy(data as never, req as never),
    ).resolves.toEqual({ version: 2 });
    expect(configureLeavePolicy).toHaveBeenCalledWith(
      prisma,
      TENANT,
      ORG,
      ACTOR,
      data,
      SCOPE,
    );
  });
});
