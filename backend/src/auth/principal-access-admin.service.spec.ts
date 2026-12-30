import { ConflictException } from '@nestjs/common';
import { PrincipalAccessAdminService } from './principal-access-admin.service';
import { evaluatePrincipalAuthority } from '../common/graph-principal-capabilities-policy-helper';
import { listGrantDeliveries } from './principal-grant-delivery.helper';
import { runExitFence } from './principal-exit-fence.helper';

jest.mock('../common/graph-principal-capabilities-policy-helper', () => ({
  evaluatePrincipalAuthority: jest.fn(),
}));
jest.mock('./principal-grant-delivery.helper', () => ({
  listGrantDeliveries: jest.fn(),
}));
jest.mock('./principal-exit-fence.helper', () => ({
  ...jest.requireActual('./principal-exit-fence.helper'),
  runExitFence: jest.fn(),
}));

const evalAuth = evaluatePrincipalAuthority as jest.Mock;
const actor = { tenantId: 't1', principalId: 'p1', mfaVerified: true } as never;

function build() {
  const store = {
    listGrants: jest.fn().mockResolvedValue([]),
    findGrant: jest.fn(),
  };
  const grants = {
    store: () => store,
    delegableSet: jest.fn().mockResolvedValue({
      canIssue: true,
      operations: [{ operationId: 'b.op' }, { operationId: 'a.op' }],
      authorityStamp: 'stamp',
    }),
  };
  const prisma = {
    access_custom_roles: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }) => ({ id: 'cr1', ...data })),
    },
    access_exit_fences: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn(),
    },
    access_exit_work_items: { createMany: jest.fn() },
    // The leaver of these rows holds no administrator grant.
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(async (fn: (t: unknown) => unknown) =>
    fn(prisma),
  );
  return {
    store,
    grants,
    prisma,
    svc: new PrincipalAccessAdminService(prisma as never, grants as never),
  };
}

beforeEach(() => jest.resetAllMocks());

describe('PrincipalAccessAdminService', () => {
  describe('list', () => {
    it('passes the actor tenant and filters, and pages with a keyset cursor', async () => {
      const t = build();
      t.store.listGrants.mockResolvedValue([{ id: 'g1' }, { id: 'g2' }]);
      const r = await t.svc.list(actor, {
        organization_id: 'o1',
        principal_id: 'x',
        cursor: 'c',
        limit: 2,
      } as never);
      expect(t.store.listGrants).toHaveBeenCalledWith({
        tenantId: 't1',
        organizationId: 'o1',
        principalId: 'x',
        cursor: 'c',
        take: 2,
      });
      expect(r.next_cursor).toBe('g2');
    });
    it('defaults the page size to 25 and ends paging on a short page', async () => {
      const t = build();
      t.store.listGrants.mockResolvedValue([{ id: 'g1' }]);
      const r = await t.svc.list(actor, {} as never);
      expect(t.store.listGrants).toHaveBeenCalledWith(
        expect.objectContaining({ take: 25 }),
      );
      expect(r.next_cursor).toBeNull();
    });
  });

  describe('check', () => {
    it('evaluates the caller own authority on the request path', async () => {
      const t = build();
      evalAuth.mockResolvedValue({ allowed: true });
      await t.svc.check(actor, {
        operation_id: 'op',
        organization_id: 'o1',
        purpose: 'pp',
      } as never);
      expect(evalAuth).toHaveBeenCalledWith(
        t.store,
        expect.objectContaining({
          tenantId: 't1',
          principalId: 'p1',
          organizationId: 'o1',
          operationId: 'op',
          context: { path: 'request', mfaVerified: true, purpose: 'pp' },
        }),
      );
    });
    it('defaults organization and purpose to null', async () => {
      const t = build();
      await t.svc.check(actor, { operation_id: 'op' } as never);
      expect(evalAuth.mock.calls[0][1]).toMatchObject({
        organizationId: null,
        context: { purpose: null },
      });
    });
  });

  describe('deliveries', () => {
    it('hides an unknown grant as not found', async () => {
      const t = build();
      t.store.findGrant.mockResolvedValue(null);
      await expect(t.svc.deliveries(actor, 'g1')).rejects.toMatchObject({
        message: 'Not found',
      });
      expect(t.store.findGrant).toHaveBeenCalledWith('t1', 'g1');
      expect(evalAuth).not.toHaveBeenCalled();
    });
    it('hides a grant the actor cannot read, with the same answer', async () => {
      const t = build();
      t.store.findGrant.mockResolvedValue({
        id: 'g1',
        organization_id: 'o9',
        status: 'ACTIVE',
      });
      evalAuth.mockResolvedValue({ allowed: false });
      await expect(t.svc.deliveries(actor, 'g1')).rejects.toMatchObject({
        message: 'Not found',
      });
      expect(evalAuth.mock.calls[0][1]).toMatchObject({
        organizationId: 'o9',
        operationId: 'access.grant.read',
        tenantId: 't1',
      });
      expect(listGrantDeliveries).not.toHaveBeenCalled();
    });
    it('lists deliveries under the grant tenant and school', async () => {
      const t = build();
      t.store.findGrant.mockResolvedValue({
        id: 'g1',
        organization_id: 'o1',
        status: 'ACTIVE',
      });
      evalAuth.mockResolvedValue({ allowed: true });
      (listGrantDeliveries as jest.Mock).mockResolvedValue([{ id: 'd1' }]);
      await expect(t.svc.deliveries(actor, 'g1')).resolves.toEqual({
        grant_status: 'ACTIVE',
        deliveries: [{ id: 'd1' }],
      });
      expect(listGrantDeliveries).toHaveBeenCalledWith(
        t.prisma,
        't1',
        'o1',
        'g1',
      );
    });
  });

  it('composerOptions shows only the sorted delegable operations at the school', async () => {
    const t = build();
    await expect(t.svc.composerOptions(actor, 'o1')).resolves.toEqual({
      organization_id: 'o1',
      scope_kind: 'SCHOOL',
      operations: ['a.op', 'b.op'],
      authority_stamp: 'stamp',
    });
    expect(t.grants.delegableSet).toHaveBeenCalledWith(actor, 'SCHOOL', 'o1');
  });

  describe('compose', () => {
    const dto = {
      organization_id: 'o1',
      intent_id: 'i1',
      name: 'Role',
      components: [
        { operations: ['a.op'], purposes: [], forbidden_purposes: [] },
      ],
    };
    it('creates the role scoped to tenant+school with the creator recorded', async () => {
      const t = build();
      await t.svc.compose(actor, dto as never);
      expect(t.prisma.access_custom_roles.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 't1', organization_id: 'o1', intent_id: 'i1' },
      });
      expect(
        t.prisma.access_custom_roles.create.mock.calls[0][0].data,
      ).toMatchObject({
        tenant_id: 't1',
        organization_id: 'o1',
        name: 'Role',
        created_by: 'p1',
        intent_id: 'i1',
        operations: ['a.op'],
      });
    });
    it('replays an identical request to the stored role without a second create', async () => {
      const t = build();
      await t.svc.compose(actor, dto as never);
      const stored =
        await t.prisma.access_custom_roles.create.mock.results[0].value;
      t.prisma.access_custom_roles.findFirst.mockResolvedValue(stored);
      await expect(t.svc.compose(actor, dto as never)).resolves.toBe(stored);
      expect(t.prisma.access_custom_roles.create).toHaveBeenCalledTimes(1);
    });
    it('refuses a reused intent with a different request', async () => {
      const t = build();
      t.prisma.access_custom_roles.findFirst.mockResolvedValue({
        request_digest: 'different',
      });
      await expect(t.svc.compose(actor, dto as never)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(t.prisma.access_custom_roles.create).not.toHaveBeenCalled();
    });
    it('refuses an operation the actor cannot delegate', async () => {
      const t = build();
      await expect(
        t.svc.compose(actor, {
          ...dto,
          components: [
            { operations: ['z.op'], purposes: [], forbidden_purposes: [] },
          ],
        } as never),
      ).rejects.toBeDefined();
      expect(t.prisma.access_custom_roles.create).not.toHaveBeenCalled();
    });
  });

  describe('scheduleExit', () => {
    const dto = {
      principal_id: 'p2',
      organization_id: 'o1',
      intent_id: 'i1',
      effective_at: '2030-01-01T00:00:00Z',
    };
    it('refuses to fence the actor own exit', async () => {
      const t = build();
      await expect(
        t.svc.scheduleExit(actor, { ...dto, principal_id: 'p1' } as never),
      ).rejects.toBeDefined();
      expect(t.prisma.$transaction).not.toHaveBeenCalled();
    });
    it('creates the fence and one work item per duty in one transaction, then holds a future fence', async () => {
      const t = build();
      t.prisma.access_exit_fences.create.mockResolvedValue({
        id: 'f1',
        tenant_id: 't1',
        organization_id: 'o1',
        principal_id: 'p2',
        created_by: 'p1',
        effective_at: new Date('2030-01-01T00:00:00Z'),
      });
      const r = await t.svc.scheduleExit(actor, dto as never);
      expect(
        t.prisma.access_exit_fences.create.mock.calls[0][0].data,
      ).toMatchObject({
        tenant_id: 't1',
        organization_id: 'o1',
        status: 'SCHEDULED',
        created_by: 'p1',
        intent_id: 'i1',
      });
      const items =
        t.prisma.access_exit_work_items.createMany.mock.calls[0][0].data;
      expect(items).toHaveLength(6);
      expect(
        items.every(
          (i: {
            tenant_id: string;
            organization_id: string;
            fence_id: string;
          }) =>
            i.tenant_id === 't1' &&
            i.organization_id === 'o1' &&
            i.fence_id === 'f1',
        ),
      ).toBe(true);
      expect(r).toMatchObject({ due: false, items: {} });
      expect(runExitFence).not.toHaveBeenCalled();
    });
    it('replays an identical intent onto the stored fence without creating another', async () => {
      const t = build();
      t.prisma.access_exit_fences.create.mockResolvedValue({
        id: 'f1',
        tenant_id: 't1',
        organization_id: 'o1',
        principal_id: 'p2',
        created_by: 'p1',
        effective_at: new Date('2030-01-01T00:00:00Z'),
      });
      await t.svc.scheduleExit(actor, dto as never);
      const created = t.prisma.access_exit_fences.create.mock.calls[0][0].data;
      t.prisma.access_exit_fences.findFirst.mockResolvedValue({
        id: 'f1',
        tenant_id: 't1',
        organization_id: 'o1',
        principal_id: 'p2',
        created_by: 'p1',
        effective_at: new Date('2030-01-01T00:00:00Z'),
        request_digest: created.request_digest,
      });
      await t.svc.scheduleExit(actor, dto as never);
      expect(t.prisma.access_exit_fences.create).toHaveBeenCalledTimes(1);
    });
    it('refuses a reused intent with a different request', async () => {
      const t = build();
      t.prisma.access_exit_fences.findFirst.mockResolvedValue({
        request_digest: 'other',
      });
      await expect(
        t.svc.scheduleExit(actor, dto as never),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('runDueExitFences', () => {
    const now = new Date('2030-06-01T00:00:00Z');
    const fence = (id: string) => ({
      id,
      tenant_id: 't1',
      organization_id: 'o1',
      principal_id: 'p2',
      created_by: 'p1',
      effective_at: new Date('2030-01-01T00:00:00Z'),
    });

    it('sweeps only due SCHEDULED fences, oldest first, capped at 100', async () => {
      const t = build();
      await t.svc.runDueExitFences(now, 500);
      expect(t.prisma.access_exit_fences.findMany).toHaveBeenCalledWith({
        where: { status: 'SCHEDULED', effective_at: { lte: now } },
        orderBy: { effective_at: 'asc' },
        take: 100,
      });
      await t.svc.runDueExitFences(now);
      expect(t.prisma.access_exit_fences.findMany.mock.calls[1][0].take).toBe(
        50,
      );
    });

    it('marks a fence FENCED only once grants and sessions are both DONE', async () => {
      const t = build();
      t.prisma.access_exit_fences.findMany.mockResolvedValue([
        fence('f1'),
        fence('f2'),
      ]);
      evalAuth.mockResolvedValue({ allowed: true });
      (runExitFence as jest.Mock)
        .mockResolvedValueOnce({
          due: true,
          items: { GRANTS: 'DONE', SESSIONS: 'DONE' },
        })
        .mockResolvedValueOnce({
          due: true,
          items: { GRANTS: 'DONE', SESSIONS: 'FAILED' },
        });
      const report = await t.svc.runDueExitFences(now);
      expect(report.ran).toBe(2);
      expect(t.prisma.access_exit_fences.updateMany).toHaveBeenCalledTimes(1);
      expect(t.prisma.access_exit_fences.updateMany).toHaveBeenCalledWith({
        where: { id: 'f1', tenant_id: 't1', organization_id: 'o1' },
        data: { status: 'FENCED', updated_at: now },
      });
      expect(evalAuth.mock.calls[0][1]).toMatchObject({
        principalId: 'p1',
        operationId: 'access.exit.fence',
        context: { path: 'job', mfaVerified: true },
      });
    });

    it('re-checks the creator authority and holds the fence for attention when revoked', async () => {
      const t = build();
      t.prisma.access_exit_fences.findMany.mockResolvedValue([fence('f1')]);
      evalAuth.mockResolvedValue({ allowed: false, reason: 'REVOKED' });
      const report = await t.svc.runDueExitFences(now);
      expect(runExitFence).not.toHaveBeenCalled();
      expect(t.prisma.access_exit_fences.updateMany).toHaveBeenCalledWith({
        where: { id: 'f1', tenant_id: 't1', organization_id: 'o1' },
        data: { status: 'ATTENTION', updated_at: now },
      });
      expect(report.fences[0]).toMatchObject({ fence_id: 'f1', due: true });
    });

    it('a failing fence is reported failed and the sweep continues', async () => {
      const t = build();
      t.prisma.access_exit_fences.findMany.mockResolvedValue([
        fence('f1'),
        fence('f2'),
      ]);
      evalAuth
        .mockResolvedValueOnce({ allowed: false, reason: 'x' })
        .mockResolvedValueOnce({ allowed: true });
      t.prisma.access_exit_fences.updateMany.mockRejectedValueOnce(
        new Error('db'),
      );
      (runExitFence as jest.Mock).mockResolvedValue({
        due: true,
        items: { GRANTS: 'PENDING' },
      });
      const report = await t.svc.runDueExitFences(now);
      expect(report.fences[0]).toMatchObject({ fence_id: 'f1', failed: true });
      expect(report.fences[1]).toMatchObject({ fence_id: 'f2', due: true });
    });
  });
});
