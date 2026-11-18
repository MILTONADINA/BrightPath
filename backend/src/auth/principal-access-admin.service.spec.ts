jest.mock('../common/graph-principal-capabilities-policy-helper', () => ({
  evaluatePrincipalAuthority: jest.fn(),
}));
jest.mock('./principal-grant-delivery.helper', () => ({ listGrantDeliveries: jest.fn() }));
jest.mock('./principal-exit-fence.helper', () => ({
  ...jest.requireActual('./principal-exit-fence.helper'),
  runExitFence: jest.fn(),
}));
jest.mock('./principal-custom-role.helper', () => ({
  composeCustomRole: jest.fn(),
  delegableOperationIds: jest.fn(),
}));

import { ConflictException } from '@nestjs/common';
import { PrincipalAccessAdminService } from './principal-access-admin.service';
import { evaluatePrincipalAuthority } from '../common/graph-principal-capabilities-policy-helper';
import { listGrantDeliveries } from './principal-grant-delivery.helper';
import { runExitFence } from './principal-exit-fence.helper';
import { composeCustomRole, delegableOperationIds } from './principal-custom-role.helper';
import { requestDigest } from './principal-capabilities.helper';
import { ErrorCode } from '../common/errors/error-codes';

const actor = { tenantId: 't-1', principalId: 'p-1', mfaVerified: true } as never;
const evalMock = evaluatePrincipalAuthority as jest.Mock;

function setup() {
  const store = { listGrants: jest.fn(), findGrant: jest.fn() };
  const tx = {
    access_exit_fences: { create: jest.fn().mockResolvedValue({ id: 'f-new' }) },
    access_exit_work_items: { createMany: jest.fn() },
  };
  const prisma = {
    access_custom_roles: { findFirst: jest.fn(), create: jest.fn((a) => Promise.resolve(a.data)) },
    access_exit_fences: { findFirst: jest.fn(), findMany: jest.fn(), updateMany: jest.fn() },
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  const grants = {
    store: () => store,
    delegableSet: jest.fn().mockResolvedValue({ authorityStamp: 'stamp' }),
  };
  return { store, tx, prisma, grants, svc: new PrincipalAccessAdminService(prisma as never, grants as never) };
}

const fence = (over: Record<string, unknown> = {}) => ({
  id: 'f-1',
  tenant_id: 't-1',
  organization_id: 'o-1',
  principal_id: 'p-2',
  created_by: 'p-1',
  effective_at: new Date('2026-01-01'),
  ...over,
});

afterEach(() => jest.clearAllMocks());

describe('PrincipalAccessAdminService', () => {
  it('list pages with a cursor only on a full page', async () => {
    const { svc, store } = setup();
    store.listGrants.mockResolvedValueOnce([{ id: 'a' }, { id: 'b' }]);
    await expect(svc.list(actor, { organization_id: 'o-1', limit: 2 } as never)).resolves.toEqual({
      items: [{ id: 'a' }, { id: 'b' }],
      next_cursor: 'b',
    });
    expect(store.listGrants.mock.calls[0][0]).toMatchObject({ tenantId: 't-1', organizationId: 'o-1', take: 2 });
    store.listGrants.mockResolvedValueOnce([{ id: 'a' }]);
    const page = await svc.list(actor, { organization_id: 'o-1' } as never);
    expect(page.next_cursor).toBeNull();
    expect(store.listGrants.mock.calls[1][0].take).toBe(25);
  });

  it('check explains the caller own access', async () => {
    const { svc } = setup();
    evalMock.mockResolvedValue({ allowed: false, reason: 'NO_GRANT' });
    await expect(svc.check(actor, { operation_id: 'x' } as never)).resolves.toEqual({
      allowed: false,
      reason: 'NO_GRANT',
    });
    expect(evalMock.mock.calls[0][1]).toMatchObject({
      tenantId: 't-1',
      principalId: 'p-1',
      organizationId: null,
      context: { path: 'request', mfaVerified: true, purpose: null },
    });
    await svc.check(actor, { operation_id: 'x', organization_id: 'o', purpose: 'pp' } as never);
    expect(evalMock.mock.calls[1][1].context.purpose).toBe('pp');
  });

  describe('deliveries', () => {
    it('is non-disclosing for a missing grant', async () => {
      const { svc, store } = setup();
      store.findGrant.mockResolvedValue(null);
      await expect(svc.deliveries(actor, 'g')).rejects.toMatchObject({ code: ErrorCode.ACCESS_GRANT_NOT_FOUND });
      expect(evalMock).not.toHaveBeenCalled();
    });

    it('is non-disclosing when the actor cannot read the grant', async () => {
      const { svc, store } = setup();
      store.findGrant.mockResolvedValue({ id: 'g', organization_id: 'o', status: 'ACTIVE' });
      evalMock.mockResolvedValue({ allowed: false });
      await expect(svc.deliveries(actor, 'g')).rejects.toMatchObject({ code: ErrorCode.ACCESS_GRANT_NOT_FOUND });
      expect(listGrantDeliveries).not.toHaveBeenCalled();
    });

    it('returns delivery facts scoped to tenant and school', async () => {
      const { svc, store, prisma } = setup();
      store.findGrant.mockResolvedValue({ id: 'g', organization_id: 'o', status: 'ACTIVE' });
      evalMock.mockResolvedValue({ allowed: true });
      (listGrantDeliveries as jest.Mock).mockResolvedValue([{ id: 'd' }]);
      await expect(svc.deliveries(actor, 'g')).resolves.toEqual({
        grant_status: 'ACTIVE',
        deliveries: [{ id: 'd' }],
      });
      expect(listGrantDeliveries).toHaveBeenCalledWith(prisma, 't-1', 'o', 'g');
    });
  });

  it('composerOptions lists only delegable operations', async () => {
    const { svc, grants } = setup();
    (delegableOperationIds as jest.Mock).mockReturnValue(['op.a']);
    await expect(svc.composerOptions(actor, 'o-1')).resolves.toEqual({
      organization_id: 'o-1',
      scope_kind: 'SCHOOL',
      operations: ['op.a'],
      authority_stamp: 'stamp',
    });
    expect(grants.delegableSet).toHaveBeenCalledWith(actor, 'SCHOOL', 'o-1');
  });

  describe('compose', () => {
    const dto = { organization_id: 'o-1', intent_id: 'i', name: 'R', components: [] } as never;

    it('replays an identical intent and rejects a different request', async () => {
      const { svc, prisma } = setup();
      prisma.access_custom_roles.findFirst.mockResolvedValueOnce({ request_digest: requestDigest(dto) });
      await expect(svc.compose(actor, dto)).resolves.toEqual({ request_digest: requestDigest(dto) });
      prisma.access_custom_roles.findFirst.mockResolvedValueOnce({ request_digest: 'other' });
      await expect(svc.compose(actor, dto)).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.access_custom_roles.create).not.toHaveBeenCalled();
    });

    it('creates the composed role in the actor tenant', async () => {
      const { svc, prisma } = setup();
      prisma.access_custom_roles.findFirst.mockResolvedValue(null);
      (composeCustomRole as jest.Mock).mockReturnValue({ components: [], operations: ['op'], forbidden_purposes: [] });
      await expect(svc.compose(actor, dto)).resolves.toMatchObject({
        tenant_id: 't-1',
        created_by: 'p-1',
        operations: ['op'],
      });
    });
  });

  describe('scheduleExit', () => {
    const dto = { principal_id: 'p-2', organization_id: 'o-1', intent_id: 'i', effective_at: '2026-01-01T00:00:00Z' } as never;

    it('refuses fencing your own exit', async () => {
      const { svc } = setup();
      await expect(svc.scheduleExit(actor, { ...(dto as object), principal_id: 'p-1' } as never)).rejects.toMatchObject({
        code: ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
      });
    });

    it('rejects a reused intent with a different request', async () => {
      const { svc, prisma } = setup();
      prisma.access_exit_fences.findFirst.mockResolvedValue({ request_digest: 'x' });
      await expect(svc.scheduleExit(actor, dto)).rejects.toBeInstanceOf(ConflictException);
    });

    it('creates a fence with one work item per duty and processes it when due', async () => {
      const { svc, prisma, tx } = setup();
      prisma.access_exit_fences.findFirst.mockResolvedValue(null);
      tx.access_exit_fences.create.mockResolvedValue(fence());
      evalMock.mockResolvedValue({ allowed: true });
      (runExitFence as jest.Mock).mockResolvedValue({ due: true, items: { GRANTS: 'DONE', SESSIONS: 'DONE' } });
      const out = await svc.scheduleExit(actor, dto);
      expect(out.fence).toMatchObject({ id: 'f-1' });
      expect(tx.access_exit_work_items.createMany.mock.calls[0][0].data.length).toBeGreaterThan(1);
      expect(prisma.access_exit_fences.updateMany).toHaveBeenCalledWith({
        where: { id: 'f-1', tenant_id: 't-1', organization_id: 'o-1' },
        data: { status: 'FENCED', updated_at: expect.any(Date) },
      });
    });

    it('replays a prior fence that is not yet due', async () => {
      const { svc, prisma } = setup();
      const prior = { ...fence({ effective_at: new Date(Date.now() + 86_400_000) }), request_digest: requestDigest(dto) };
      prisma.access_exit_fences.findFirst.mockResolvedValue(prior);
      await expect(svc.scheduleExit(actor, dto)).resolves.toEqual({ fence: prior, due: false, items: {} });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('runDueExitFences', () => {
    it('holds a fence for attention when the creator lost authority', async () => {
      const { svc, prisma } = setup();
      prisma.access_exit_fences.findMany.mockResolvedValue([fence()]);
      evalMock.mockResolvedValue({ allowed: false, reason: 'REVOKED' });
      const report = await svc.runDueExitFences(new Date('2026-02-01'), 500);
      expect(prisma.access_exit_fences.findMany.mock.calls[0][0].take).toBe(100);
      expect(report).toEqual({ ran: 1, fences: [{ fence_id: 'f-1', due: true, items: {} }] });
      expect(prisma.access_exit_fences.updateMany.mock.calls[0][0].data.status).toBe('ATTENTION');
      expect(evalMock.mock.calls[0][1]).toMatchObject({ principalId: 'p-1', context: { path: 'job' } });
    });

    it('leaves a partial fence SCHEDULED and reports failures', async () => {
      const { svc, prisma } = setup();
      prisma.access_exit_fences.findMany.mockResolvedValue([fence(), fence({ id: 'f-2' })]);
      evalMock.mockResolvedValue({ allowed: true });
      (runExitFence as jest.Mock)
        .mockResolvedValueOnce({ due: true, items: { GRANTS: 'DONE', SESSIONS: 'PENDING' } })
        .mockRejectedValueOnce(new Error('boom'));
      const report = await svc.runDueExitFences(new Date('2026-02-01'));
      expect(report.fences[1]).toEqual({ fence_id: 'f-2', due: true, items: {}, failed: true });
      expect(prisma.access_exit_fences.updateMany).not.toHaveBeenCalled();
    });

    it('defaults its clock and page size', async () => {
      const { svc, prisma } = setup();
      prisma.access_exit_fences.findMany.mockResolvedValue([]);
      await expect(svc.runDueExitFences()).resolves.toEqual({ ran: 0, fences: [] });
      expect(prisma.access_exit_fences.findMany.mock.calls[0][0].take).toBe(50);
    });
  });
});
