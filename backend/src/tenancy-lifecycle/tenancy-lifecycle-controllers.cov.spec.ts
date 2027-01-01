import { CommercialOfferController } from './commercial-offer.controller';
import { TenantSubscriptionTermsController } from './tenant-subscription-terms.controller';
import { TenantRestrictionController } from './tenant-restriction.controller';
import { EntitlementSuspensionController } from './entitlement-suspension.controller';
import { TenantCancellationController } from './tenant-cancellation.controller';
import { SchoolRenameController } from './school-rename.controller';
import { SchoolMoveController } from './school-move.controller';
import { SchoolCreateController } from './school-create.controller';
import { SchoolArchiveController } from './school-archive.controller';
import { LifecycleTimelineController } from './lifecycle-timeline.controller';
import { StaffTransferController } from './staff-transfer.controller';

const ACTOR = 'actor-1';
const TENANT = 'tenant-1';
const ID = 'id-1';
const SCOPE = { tenantWide: false, organizationIds: ['o-1'] };
const dto: any = { intent_id: 'x' };
const req: any = {
  user: { sub: ACTOR, tenant_id: TENANT },
  organizationScope: SCOPE,
};
const denial = new Error('NOT_GRANTED');

function authority() {
  return {
    assert: jest.fn().mockResolvedValue(undefined),
    assertGranted: jest.fn().mockResolvedValue(undefined),
  };
}
const svc = (...names: string[]) =>
  Object.fromEntries(
    names.map((n) => [n, jest.fn().mockResolvedValue({ r: n })]),
  ) as Record<string, jest.Mock>;

describe('operator catalogue and subscription controllers', () => {
  it('CommercialOfferController grants before every service call', async () => {
    const a = authority();
    const offers = svc('listForOperator', 'createDraft', 'approve');
    const c = new CommercialOfferController(a as never, offers as never);
    await expect(c.list({ limit: 1 } as any, req)).resolves.toEqual({
      r: 'listForOperator',
    });
    expect(a.assertGranted).toHaveBeenCalledWith(ACTOR, 'saas.catalog.manage');
    await c.create(dto, req);
    expect(a.assert).toHaveBeenCalledWith(ACTOR, 'saas.catalog.manage', req);
    expect(offers.createDraft).toHaveBeenCalledWith(ACTOR, dto);
    await c.approve(ID, {} as any, req);
    expect(a.assert).toHaveBeenLastCalledWith(
      ACTOR,
      'saas.catalog.approve',
      req,
    );
    expect(offers.approve).toHaveBeenCalledWith(ACTOR, ID);
  });

  it('CommercialOfferController never reaches the service when the grant is denied', async () => {
    const a = authority();
    a.assert.mockRejectedValue(denial);
    a.assertGranted.mockRejectedValue(denial);
    const offers = svc('listForOperator', 'createDraft', 'approve');
    const c = new CommercialOfferController(a as never, offers as never);
    await expect(c.list({} as any, req)).rejects.toBe(denial);
    await expect(c.create(dto, req)).rejects.toBe(denial);
    await expect(c.approve(ID, {} as any, req)).rejects.toBe(denial);
    expect(Object.values(offers).every((f) => f.mock.calls.length === 0)).toBe(
      true,
    );
  });

  it('TenantSubscriptionTermsController activates and starts trials for the path tenant', async () => {
    const a = authority();
    const activation = svc('activate');
    const trials = svc('start');
    const c = new TenantSubscriptionTermsController(
      a as never,
      activation as never,
      trials as never,
      {} as never,
      { invalidateTenantCache: jest.fn() } as never,
    );
    await c.activate(TENANT, dto, req);
    expect(a.assert).toHaveBeenCalledWith(ACTOR, 'saas.activate', req);
    expect(activation.activate).toHaveBeenCalledWith(TENANT, ACTOR, dto);
    await c.startTrial(TENANT, dto, req);
    expect(a.assert).toHaveBeenLastCalledWith(
      ACTOR,
      'saas.trial.start',
      req,
      undefined,
      undefined,
    );
    expect(trials.start).toHaveBeenCalledWith(
      TENANT,
      ACTOR,
      dto,
      undefined,
      expect.any(Function),
    );
    a.assert.mockRejectedValue(denial);
    await expect(c.startTrial(TENANT, dto, req)).rejects.toBe(denial);
    expect(trials.start).toHaveBeenCalledTimes(1);
  });
});

describe('tenant state controllers', () => {
  it('TenantRestrictionController restricts and lifts under distinct grants', async () => {
    const a = authority();
    const s = svc('restrict', 'lift');
    const c = new TenantRestrictionController(a as never, s as never);
    await c.restrict(TENANT, dto, req);
    expect(a.assert).toHaveBeenCalledWith(ACTOR, 'tenant.restrict', req);
    expect(s.restrict).toHaveBeenCalledWith(TENANT, ACTOR, dto);
    await c.lift(TENANT, 'r-1', dto, req);
    expect(a.assert).toHaveBeenLastCalledWith(
      ACTOR,
      'tenant.restrict.lift',
      req,
    );
    expect(s.lift).toHaveBeenCalledWith(TENANT, 'r-1', ACTOR, dto);
    a.assert.mockRejectedValue(denial);
    await expect(c.restrict(TENANT, dto, req)).rejects.toBe(denial);
    expect(s.restrict).toHaveBeenCalledTimes(1);
    await expect(c.lift(TENANT, 'r-1', dto, req)).rejects.toBe(denial);
    expect(s.lift).toHaveBeenCalledTimes(1);
  });

  it('EntitlementSuspensionController suspends and lifts under saas.suspend', async () => {
    const a = authority();
    const s = svc('suspend', 'lift');
    const c = new EntitlementSuspensionController(a as never, s as never);
    await c.suspend(TENANT, 'sub-1', dto, req);
    expect(s.suspend).toHaveBeenCalledWith(
      TENANT,
      'sub-1',
      ACTOR,
      dto,
      undefined,
      expect.any(Function),
    );
    await c.lift(TENANT, 'sub-1', 'sus-1', dto, req);
    expect(s.lift).toHaveBeenCalledWith(
      TENANT,
      'sub-1',
      'sus-1',
      ACTOR,
      dto,
      undefined,
      expect.any(Function),
    );
    expect(a.assert).toHaveBeenCalledTimes(2);
    expect(a.assert).toHaveBeenCalledWith(
      ACTOR,
      'saas.suspend',
      req,
      undefined,
      undefined,
    );
    a.assert.mockRejectedValue(denial);
    await expect(c.lift(TENANT, 'sub-1', 'sus-1', dto, req)).rejects.toBe(
      denial,
    );
    expect(s.lift).toHaveBeenCalledTimes(1);
  });

  it('TenantCancellationController cancels under tenant.cancel', async () => {
    const a = authority();
    const s = svc('cancel');
    const c = new TenantCancellationController(a as never, s as never);
    await expect(c.cancel(TENANT, dto, req)).resolves.toEqual({ r: 'cancel' });
    expect(a.assert).toHaveBeenCalledWith(ACTOR, 'tenant.cancel', req, TENANT);
    expect(s.cancel).toHaveBeenCalledWith(
      TENANT,
      ACTOR,
      dto,
      expect.any(Function),
    );
    a.assert.mockRejectedValue(denial);
    await expect(c.cancel(TENANT, dto, req)).rejects.toBe(denial);
    expect(s.cancel).toHaveBeenCalledTimes(1);
  });

  it('LifecycleTimelineController pages with defaults and requires the read grant', async () => {
    const a = authority();
    const s = svc('page');
    // FR-060: the owner view reads the page's items.
    s.page.mockResolvedValue({ items: [], next_cursor: null });
    const c = new LifecycleTimelineController(a as never, s as never);
    await c.list(TENANT, {} as any, req);
    expect(a.assertGranted).toHaveBeenCalledWith(
      ACTOR,
      'tenant.lifecycle.read',
      req,
      TENANT,
    );
    expect(s.page).toHaveBeenLastCalledWith(TENANT, 25, undefined);
    await c.list(TENANT, { limit: 5, cursor: 'c' } as any, req);
    expect(s.page).toHaveBeenLastCalledWith(TENANT, 5, 'c');
    a.assertGranted.mockRejectedValue(denial);
    await expect(c.list(TENANT, {} as any, req)).rejects.toBe(denial);
    expect(s.page).toHaveBeenCalledTimes(2);
  });
});

describe('school-scoped controllers carry tenant from JWT and the caller scope', () => {
  it('SchoolRenameController', async () => {
    const a = authority();
    const s = svc('rename');
    const c = new SchoolRenameController(a as never, s as never);
    await c.rename(ID, dto, req);
    expect(a.assertGranted).toHaveBeenCalledWith(ACTOR, 'school.rename', req);
    expect(s.rename).toHaveBeenCalledWith(TENANT, ID, ACTOR, SCOPE, dto);
    await expect(
      c.rename(ID, dto, { user: { sub: ACTOR } } as any),
    ).rejects.toThrow('Tenant context required');
    expect(s.rename).toHaveBeenCalledTimes(1);
  });

  it('SchoolCreateController', async () => {
    const a = authority();
    const s = svc('create');
    const c = new SchoolCreateController(a as never, s as never);
    await c.create(dto, req);
    expect(a.assert).toHaveBeenCalledWith(ACTOR, 'school.create', req);
    expect(s.create).toHaveBeenCalledWith(TENANT, ACTOR, SCOPE, dto);
    a.assert.mockRejectedValue(denial);
    await expect(c.create(dto, req)).rejects.toBe(denial);
    expect(s.create).toHaveBeenCalledTimes(1);
  });

  it('SchoolArchiveController', async () => {
    const a = authority();
    const s = svc('archive');
    const c = new SchoolArchiveController(a as never, s as never);
    await c.archive(ID, dto, req);
    expect(a.assert).toHaveBeenCalledWith(ACTOR, 'school.archive', req);
    expect(s.archive).toHaveBeenCalledWith(TENANT, ID, ACTOR, SCOPE, dto);
    a.assert.mockRejectedValue(denial);
    await expect(c.archive(ID, dto, req)).rejects.toBe(denial);
    expect(s.archive).toHaveBeenCalledTimes(1);
  });

  it('StaffTransferController', async () => {
    const a = authority();
    const s = svc('transfer');
    const c = new StaffTransferController(a as never, s as never);
    await c.transfer(dto, req);
    expect(a.assertGranted).toHaveBeenCalledWith(
      ACTOR,
      'staff.school.transfer',
      req,
    );
    expect(s.transfer).toHaveBeenCalledWith(TENANT, ACTOR, SCOPE, dto);
  });

  it('SchoolMoveController moves under school.move', async () => {
    const a = authority();
    const s = svc('move', 'topology');
    const c = new SchoolMoveController(a as never, s as never);
    await c.move(ID, dto, req);
    expect(a.assertGranted).toHaveBeenCalledWith(ACTOR, 'school.move', req);
    expect(s.move).toHaveBeenCalledWith(TENANT, ID, ACTOR, SCOPE, dto);
  });

  it('SchoolMoveController topology accepts either grant and refuses with neither', async () => {
    const a = authority();
    const s = svc('move', 'topology');
    const c = new SchoolMoveController(a as never, s as never);
    await c.topology({ after: 'x', limit: 3 } as any, req);
    expect(a.assertGranted).toHaveBeenCalledTimes(1);
    expect(s.topology).toHaveBeenCalledWith(TENANT, SCOPE, 'x', 3);
    a.assertGranted.mockClear();
    a.assertGranted
      .mockRejectedValueOnce(denial)
      .mockResolvedValueOnce(undefined);
    await c.topology({} as any, req);
    expect(a.assertGranted).toHaveBeenNthCalledWith(
      2,
      ACTOR,
      'staff.school.transfer',
      req,
    );
    a.assertGranted.mockRejectedValue(denial);
    s.topology.mockClear();
    await expect(c.topology({} as any, req)).rejects.toBe(denial);
    expect(s.topology).not.toHaveBeenCalled();
  });
});
