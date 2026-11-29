import { randomUUID } from 'node:crypto';
import { EXIT_WORK_ITEM_KINDS } from '../common/capabilities/principal-capabilities.capabilities';
import {
  EXIT_ITEM_INITIAL_STATE,
  runExitFence,
} from './principal-exit-fence.helper';
import {
  createPrismaGrantStore,
  type GrantRecord,
} from './principal-grant.store';
import {
  exitPrisma,
  issueHarness,
} from './principal-capabilities.issue.spec-helper';
import {
  ADMIN,
  MemoryGrantStore,
  SCHOOL_A,
  T1,
  TEACHER,
  actor,
  adminGrant,
  grant,
  liveFor,
  pinClockToNow,
} from './principal-capabilities.spec-helper';

jest.mock('./session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn().mockResolvedValue({ count: 1 }),
}));
import { revokeAllUserSessions } from './session-tracking.helper';

/**
 * INV-VERIFY-013 (FEATURE-30): the Prisma GrantStore reads at most 200 live
 * grants of one principal at one scope, ordered by id. "Fence ALL live
 * grants" (FR-013) and "NO live grant conflicts with the new duty"
 * (FR-010) are set decisions, so a read that hit the cap must not decide
 * them. The store double below applies the same cap and order as the Prisma
 * adapter (the adapter's own completeness is pinned at the end).
 */
const CAP = 200;
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

class CappedGrantStore extends MemoryGrantStore {
  private async capped(
    input: Parameters<MemoryGrantStore['findLiveGrants']>[0],
  ) {
    const all = (await super.findLiveGrants(input)).sort((a, b) =>
      a.id.localeCompare(b.id),
    );
    return { grants: all.slice(0, CAP), complete: all.length < CAP };
  }

  override async findLiveGrants(
    input: Parameters<MemoryGrantStore['findLiveGrants']>[0],
  ): Promise<GrantRecord[]> {
    return (await this.capped(input)).grants;
  }

  override findLiveGrantSet(
    input: Parameters<MemoryGrantStore['findLiveGrants']>[0],
  ) {
    return this.capped(input);
  }
}

function teacherGrants(count: number, operations: string[]): GrantRecord[] {
  return Array.from({ length: count }, (_, i) =>
    grant({ id: id(i + 1), principal_id: TEACHER, operations }),
  );
}

describe('INV-VERIFY-013: a capped live-grant read never decides an exit or a duty conflict', () => {
  describe('FR-013 exit fence', () => {
    beforeEach(() => jest.mocked(revokeAllUserSessions).mockClear());

    function fenceWorld(count: number) {
      const store = new CappedGrantStore(
        teacherGrants(count, ['access.grant.read']),
      );
      const prisma = exitPrisma(store);
      const now = new Date();
      const fence = {
        id: randomUUID(),
        tenant_id: T1,
        organization_id: SCHOOL_A,
        principal_id: TEACHER,
        created_by: ADMIN,
        effective_at: new Date(now.getTime() - 1000),
      };
      for (const kind of EXIT_WORK_ITEM_KINDS) {
        prisma.items.push({
          fence_id: fence.id,
          tenant_id: T1,
          organization_id: SCHOOL_A,
          kind,
          state: EXIT_ITEM_INITIAL_STATE[kind],
        });
      }
      const item = (kind: string) => prisma.items.find((i) => i.kind === kind);
      return { store, prisma, fence, now, item };
    }

    it('FR-013: 201 live grants are not "all fenced" after a capped read; the next run completes the exit', async () => {
      const { store, prisma, fence, now, item } = fenceWorld(CAP + 1);
      const first = await runExitFence(
        prisma as never,
        fence,
        now,
        () => store,
      );
      expect(first.items.GRANTS).not.toBe('DONE');
      expect(item('GRANTS')?.detail).toBe('INCOMPLETE_READ');
      expect(item('SESSIONS')?.state).toBe('PENDING');
      expect(revokeAllUserSessions).not.toHaveBeenCalled();
      // The grants it did see are fenced (never fewer authority, only more).
      expect(liveFor(store, TEACHER, now)).toHaveLength(1);
      const second = await runExitFence(
        prisma as never,
        fence,
        now,
        () => store,
      );
      expect(second.items.GRANTS).toBe('DONE');
      expect(item('GRANTS')?.detail).toBe('FENCED_1');
      expect(liveFor(store, TEACHER, now)).toHaveLength(0);
      expect(second.items.SESSIONS).toBe('DONE');
    });

    it('FR-013: a complete read below the cap fences everything in one run', async () => {
      const { store, prisma, fence, now, item } = fenceWorld(CAP - 1);
      const result = await runExitFence(
        prisma as never,
        fence,
        now,
        () => store,
      );
      expect(result.items.GRANTS).toBe('DONE');
      expect(item('GRANTS')?.detail).toBe(`FENCED_${CAP - 1}`);
      expect(liveFor(store, TEACHER, now)).toHaveLength(0);
    });
  });

  describe('FR-010 issue-time duty conflict', () => {
    pinClockToNow();

    function conflictWorld(filler: number) {
      const store = new CappedGrantStore([
        adminGrant(),
        ...teacherGrants(filler, ['access.grant.read']),
        grant({
          id: id(filler + 1),
          principal_id: TEACHER,
          operations: ['access.grant.issue'],
        }),
      ]);
      store.conflicts.push({
        tenant_id: T1,
        organization_id: SCHOOL_A,
        operation_a: 'access.grant.issue',
        operation_b: 'access.grant.revoke',
      });
      return store;
    }

    it('FR-010: 200 live grants, then a conflicting live duty, refuse the issue', async () => {
      const store = conflictWorld(CAP);
      const before = liveFor(store, TEACHER).length;
      await expect(
        issueHarness(store).issue({ operations: ['access.grant.revoke'] }),
      ).rejects.toMatchObject({ code: 'ACCESS.GRANT.DUTY_CONFLICT' });
      expect(liveFor(store, TEACHER)).toHaveLength(before);
    });

    it('FR-010: 200 live non-conflicting grants and no other still refuse (the read cannot prove "no conflict")', async () => {
      const store = new CappedGrantStore([
        adminGrant(),
        ...teacherGrants(CAP, ['access.grant.read']),
      ]);
      await expect(
        issueHarness(store).issue({ operations: ['access.grant.revoke'] }),
      ).rejects.toMatchObject({ code: 'ACCESS.GRANT.DUTY_CONFLICT' });
    });

    it('FR-010: a complete read with no conflicting duty still issues', async () => {
      const store = new CappedGrantStore([
        adminGrant(),
        ...teacherGrants(3, ['access.grant.read']),
      ]);
      await issueHarness(store).issue({ operations: ['access.grant.revoke'] });
      expect(liveFor(store, TEACHER)).toHaveLength(4);
    });
  });

  describe('row 87a sibling: the grantor delegable set and its stale-grantor stamp', () => {
    const grantorGrants = (count: number) => [
      adminGrant({ id: id(1) }),
      ...Array.from({ length: count - 1 }, (_, i) =>
        grant({
          id: id(i + 2),
          principal_id: ADMIN,
          operations: ['access.grant.read'],
        }),
      ),
    ];

    it('a grantor whose live grants hit the cap can issue nothing: the stamp would cover only part of the set', async () => {
      const store = new CappedGrantStore(grantorGrants(CAP));
      const { service } = issueHarness(store);
      const set = await service.delegableSet(
        actor(),
        'SCHOOL',
        SCHOOL_A,
        store,
      );
      expect(set).toMatchObject({ canIssue: false, operations: [] });
    });

    it('a grantor below the cap keeps their delegable operations', async () => {
      const store = new CappedGrantStore(grantorGrants(CAP - 1));
      const { service } = issueHarness(store);
      const set = await service.delegableSet(
        actor(),
        'SCHOOL',
        SCHOOL_A,
        store,
      );
      expect(set.canIssue).toBe(true);
    });
  });

  describe('Prisma adapter completeness', () => {
    const query = {
      tenantId: T1,
      principalId: TEACHER,
      organizationId: SCHOOL_A,
      at: new Date(),
    };
    const client = (rows: number) => ({
      access_grants: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            Array.from({ length: rows }, (_, i) => ({ id: id(i + 1) })),
          ),
      },
    });

    it('a read that returned the cap is incomplete; one below it is complete', async () => {
      const full = client(CAP);
      const capped = await createPrismaGrantStore(
        full as never,
      ).findLiveGrantSet(query);
      expect(capped.complete).toBe(false);
      expect(capped.grants).toHaveLength(CAP);
      expect(full.access_grants.findMany.mock.calls[0][0]).toMatchObject({
        where: { tenant_id: T1, principal_id: TEACHER, status: 'ACTIVE' },
        orderBy: { id: 'asc' },
        take: CAP,
      });
      const below = await createPrismaGrantStore(
        client(CAP - 1) as never,
      ).findLiveGrantSet(query);
      expect(below.complete).toBe(true);
      expect(
        await createPrismaGrantStore(client(CAP) as never).findLiveGrants(
          query,
        ),
      ).toHaveLength(CAP);
    });
  });
});
