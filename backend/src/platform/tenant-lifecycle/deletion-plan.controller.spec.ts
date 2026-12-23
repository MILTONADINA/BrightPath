import { ForbiddenException } from '@nestjs/common';
import { DeletionPlanController } from './deletion-plan.controller';

const TENANT = '11111111-1111-4111-8111-111111111111';
const PLAN = '22222222-2222-4222-8222-222222222222';
const req = (sub: string | undefined = 'op-1') =>
  ({ user: { sub, tenant_id: TENANT } }) as never;

function setup() {
  const authority = {
    assert: jest.fn().mockResolvedValue(undefined),
    assertGranted: jest.fn().mockResolvedValue(undefined),
  };
  const plans = {
    createDryRun: jest.fn().mockResolvedValue({ id: PLAN, items: [] }),
    read: jest.fn().mockResolvedValue({ id: PLAN, read: true, items: [] }),
    execute: jest
      .fn()
      .mockResolvedValue({ id: PLAN, executed: true, items: [] }),
  };
  return {
    authority,
    plans,
    ctl: new DeletionPlanController(authority as never, plans as never),
  };
}

describe('DeletionPlanController', () => {
  it('create asserts tenant.delete for the actor before creating the dry run', async () => {
    const { ctl, authority, plans } = setup();
    const dto = { intent_id: 'i' } as never;
    await expect(ctl.create(TENANT, dto, req())).resolves.toEqual({
      id: PLAN,
      items: [],
    });
    expect(authority.assert).toHaveBeenCalledWith(
      'op-1',
      'tenant.delete',
      req(),
      TENANT,
    );
    expect(plans.createDryRun).toHaveBeenCalledWith(TENANT, 'op-1', dto);
  });

  it('read needs tenant.lifecycle.read only', async () => {
    const { ctl, authority, plans } = setup();
    await expect(ctl.read(TENANT, PLAN, req())).resolves.toEqual({
      id: PLAN,
      read: true,
      items: [],
    });
    expect(authority.assertGranted).toHaveBeenCalledWith(
      'op-1',
      'tenant.lifecycle.read',
      req(),
      TENANT,
    );
    expect(authority.assert).not.toHaveBeenCalled();
    expect(plans.read).toHaveBeenCalledWith(TENANT, PLAN);
  });

  it('execute asserts tenant.delete then runs one pass', async () => {
    const { ctl, authority, plans } = setup();
    const dto = { intent_id: 'i' } as never;
    await expect(ctl.execute(TENANT, PLAN, dto, req())).resolves.toEqual({
      id: PLAN,
      executed: true,
      items: [],
    });
    expect(authority.assert).toHaveBeenCalledWith(
      'op-1',
      'tenant.delete',
      req(),
      TENANT,
    );
    expect(plans.execute).toHaveBeenCalledWith(TENANT, PLAN, 'op-1', dto);
  });

  it('refuses when the authority denies and never reaches the service', async () => {
    const { ctl, authority, plans } = setup();
    authority.assert.mockRejectedValue(new ForbiddenException('no'));
    await expect(ctl.create(TENANT, {} as never, req())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      ctl.execute(TENANT, PLAN, {} as never, req()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    authority.assertGranted.mockRejectedValue(new ForbiddenException('no'));
    await expect(ctl.read(TENANT, PLAN, req())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(plans.createDryRun).not.toHaveBeenCalled();
    expect(plans.execute).not.toHaveBeenCalled();
    expect(plans.read).not.toHaveBeenCalled();
  });

  it('refuses an impersonated request before any authority check', async () => {
    const { ctl, authority } = setup();
    const imp = { user: { sub: 'target', actorSub: 'admin' } } as never;
    await expect(ctl.create(TENANT, {} as never, imp)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(authority.assert).not.toHaveBeenCalled();
  });
});
