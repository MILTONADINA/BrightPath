import { CounselingSupportPlanController } from './counseling-support-plan.controller';

const req = { user: { tenant_id: 't1', sub: 'a1' } } as never;
const actor = { tenantId: 't1', actorId: 'a1' };

describe('CounselingSupportPlanController', () => {
  const plans = { upsertPlan: jest.fn() };
  const shares = { share: jest.fn(), withdraw: jest.fn() };
  const c = new CounselingSupportPlanController(
    plans as never,
    shares as never,
  );
  beforeEach(() => jest.resetAllMocks());

  it('upserts a plan as the tenant-scoped actor', async () => {
    plans.upsertPlan.mockResolvedValue('plan');
    const dto = {} as never;
    await expect(c.upsertPlan('case-1', dto, req)).resolves.toBe('plan');
    expect(plans.upsertPlan).toHaveBeenCalledWith(actor, 'case-1', dto);
  });

  it('shares an action as the actor', async () => {
    shares.share.mockResolvedValue('action');
    const dto = {} as never;
    await expect(c.share('case-1', dto, req)).resolves.toBe('action');
    expect(shares.share).toHaveBeenCalledWith(actor, 'case-1', dto);
  });

  it('withdraws a share and returns nothing', async () => {
    shares.withdraw.mockResolvedValue('ignored');
    await expect(c.withdraw('case-1', 'act-1', req)).resolves.toBeUndefined();
    expect(shares.withdraw).toHaveBeenCalledWith(actor, 'case-1', 'act-1');
  });

  it('refuses a request lacking identity', () => {
    expect(() =>
      c.upsertPlan('case-1', {} as never, { user: {} } as never),
    ).toThrow();
    expect(plans.upsertPlan).not.toHaveBeenCalled();
  });
});
