import { randomUUID } from 'node:crypto';
import { EXIT_WORK_ITEM_KINDS } from '../common/capabilities/principal-capabilities.capabilities';
import {
  EXIT_ITEM_INITIAL_STATE,
  runExitFence,
} from './principal-exit-fence.helper';
import {
  exitPrisma,
  revokedGrantIds,
} from './principal-capabilities.issue.spec-helper';
import {
  ADMIN,
  HOUR,
  MemoryGrantStore,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  TEACHER,
  grant,
  liveFor,
} from './principal-capabilities.spec-helper';

jest.mock('./session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn().mockResolvedValue({ count: 1 }),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { revokeAllUserSessions } = require('./session-tracking.helper') as {
  revokeAllUserSessions: jest.Mock;
};

function seedFence(prisma: ReturnType<typeof exitPrisma>, effectiveAt: Date) {
  const fence = {
    id: randomUUID(),
    tenant_id: T1,
    organization_id: SCHOOL_A,
    principal_id: TEACHER,
    created_by: ADMIN,
    effective_at: effectiveAt,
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
  return fence;
}

/** FR-013: hiring creates no grant; a scheduled exit fences grants and sessions at the boundary and keeps history. */
describe('FR-013 scheduled exit fences grants at the effective boundary', () => {
  const now = new Date();

  it('nothing is fenced before the effective boundary', async () => {
    const store = new MemoryGrantStore([grant({ principal_id: TEACHER })]);
    const prisma = exitPrisma(store);
    const fence = seedFence(prisma, new Date(now.getTime() + HOUR));
    expect(
      await runExitFence(prisma as never, fence, now, () => store),
    ).toEqual({ due: false, items: {} });
    expect(liveFor(store, TEACHER, now)).toHaveLength(1);
  });

  it('at the boundary the school grants are revoked, history is kept and the principal remains', async () => {
    const teacherGrant = grant({ principal_id: TEACHER });
    const otherSchool = grant({
      principal_id: TEACHER,
      organization_id: SCHOOL_B,
    });
    const store = new MemoryGrantStore([teacherGrant, otherSchool]);
    const prisma = exitPrisma(store);
    const fence = seedFence(prisma, new Date(now.getTime() - 1000));
    const result = await runExitFence(prisma as never, fence, now, () => store);
    expect(result.items.GRANTS).toBe('DONE');
    expect(teacherGrant.status).toBe('REVOKED');
    expect(otherSchool.status).toBe('ACTIVE');
    expect(store.grants).toHaveLength(2);
    expect(store.events).toEqual([
      expect.objectContaining({
        kind: 'REVOKED',
        grant_id: teacherGrant.id,
        reason: 'EXIT_FENCE',
      }),
    ]);
    // Another school's live grant keeps the tenant-wide sessions; this school denies at its next boundary.
    expect(result.items.SESSIONS).toBe('DONE');
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
  });

  it('ends sessions when no live grant remains in the tenant', async () => {
    const store = new MemoryGrantStore([grant({ principal_id: TEACHER })]);
    const prisma = exitPrisma(store);
    const fence = seedFence(prisma, new Date(now.getTime() - 1000));
    await runExitFence(prisma as never, fence, now, () => store);
    expect(revokeAllUserSessions).toHaveBeenCalledWith(
      prisma,
      TEACHER,
      expect.objectContaining({ tenantId: T1 }),
    );
  });

  it('BP-GRANT-REVOKE-001 a role grant revoked elsewhere does not keep sessions alive', async () => {
    revokeAllUserSessions.mockClear();
    // The other-school grant was revoked as an append-only fact; its row is still ACTIVE.
    const otherSchool = grant({
      principal_id: TEACHER,
      organization_id: SCHOOL_B,
    });
    const store = new MemoryGrantStore([
      grant({ principal_id: TEACHER }),
      otherSchool,
    ]);
    revokedGrantIds.push(otherSchool.id);
    try {
      const prisma = exitPrisma(store);
      const fence = seedFence(prisma, new Date(now.getTime() - 1000));
      await runExitFence(prisma as never, fence, now, () => store);
      expect(otherSchool.status).toBe('ACTIVE');
      expect(revokeAllUserSessions).toHaveBeenCalledWith(
        prisma,
        TEACHER,
        expect.objectContaining({ tenantId: T1 }),
      );
    } finally {
      revokedGrantIds.splice(0);
    }
  });

  it('a resumed run replays nothing twice', async () => {
    const store = new MemoryGrantStore([grant({ principal_id: TEACHER })]);
    const prisma = exitPrisma(store);
    const fence = seedFence(prisma, new Date(now.getTime() - 1000));
    await runExitFence(prisma as never, fence, now, () => store);
    prisma.items.forEach((i) => {
      if (i.kind === 'GRANTS') i.state = 'FAILED';
    });
    await runExitFence(prisma as never, fence, now, () => store);
    expect(store.events).toHaveLength(1);
  });
});
