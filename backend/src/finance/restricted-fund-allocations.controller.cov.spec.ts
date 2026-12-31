jest.mock('../alumni/alumni-onboarding-events-contribution.helper', () => ({
  resolveStaffActor: jest.fn(),
}));
jest.mock('./restricted-fund-allocation.helper', () => ({
  allocateToRestrictedFund: jest.fn(),
  correctFundAllocation: jest.fn(),
}));
import { resolveStaffActor } from '../alumni/alumni-onboarding-events-contribution.helper';
import {
  allocateToRestrictedFund,
  correctFundAllocation,
} from './restricted-fund-allocation.helper';
import { RestrictedFundAllocationsController } from './restricted-fund-allocations.controller';

describe('restricted fund allocation controller', () => {
  const actor = { tenantId: 't', organizationId: 'sch', userId: 'u' };
  const prisma = { name: 'prisma' };
  const audit = { name: 'audit' };
  const grants = { name: 'grants' };

  beforeEach(() => {
    (resolveStaffActor as jest.Mock).mockResolvedValue(actor);
  });

  it('allocates through the helper for the resolved actor', async () => {
    (allocateToRestrictedFund as jest.Mock).mockResolvedValue({ id: 'row-1' });
    const controller = new RestrictedFundAllocationsController(
      prisma as never,
      audit as never,
      grants as never,
    );
    const body = { organization_id: 'sch', intent_id: 'idem-test-1' };
    await expect(
      controller.allocate(body as never, { user: { sub: 'u' } } as never),
    ).resolves.toEqual({ id: 'row-1' });
    expect(resolveStaffActor).toHaveBeenCalledWith(
      expect.anything(),
      'sch',
      grants,
      false,
    );
    expect(allocateToRestrictedFund).toHaveBeenCalledWith(
      { prisma, audit },
      actor,
      body,
    );
  });

  it('corrects through the helper with the route id', async () => {
    (correctFundAllocation as jest.Mock).mockResolvedValue({ id: 'row-2' });
    const controller = new RestrictedFundAllocationsController(
      prisma as never,
      audit as never,
      grants as never,
    );
    const body = {
      organization_id: 'sch',
      intent_id: 'idem-test-2',
      delta_minor: '1',
      reason: 'fix',
    };
    await expect(
      controller.correct(
        { id: 'alloc-1' } as never,
        body as never,
        {} as never,
      ),
    ).resolves.toEqual({ id: 'row-2' });
    expect(correctFundAllocation).toHaveBeenCalledWith(
      { prisma, audit },
      actor,
      'alloc-1',
      body,
    );
  });
});
