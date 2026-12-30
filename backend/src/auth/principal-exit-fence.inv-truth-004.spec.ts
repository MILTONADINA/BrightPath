import { randomUUID } from 'node:crypto';
import { EXIT_WORK_ITEM_KINDS } from '../common/capabilities/principal-capabilities.capabilities';
import {
  EXIT_ITEM_INITIAL_STATE,
  runExitFence,
} from './principal-exit-fence.helper';
import { exitPrisma } from './principal-capabilities.issue.spec-helper';
import {
  ADMIN,
  MemoryGrantStore,
  SCHOOL_A,
  T1,
  TEACHER,
  grant,
} from './principal-capabilities.spec-helper';

jest.mock('./session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn().mockResolvedValue({ count: 1 }),
}));
import { revokeAllUserSessions } from './session-tracking.helper';

/**
 * INV-TRUTH-004 / FR-013: whether the exiting principal still holds a live
 * grant anywhere in the tenant is an authoritative database count. The double
 * offers a capped prefix through findMany (1000 live grants, all revoked) that
 * would read as "nothing remains", while the database count says one remains.
 */
const CAP = 1000;

function setup(remaining: Array<{ remaining: bigint }>) {
  const store = new MemoryGrantStore([grant({ principal_id: TEACHER })]);
  const prisma = exitPrisma(store);
  const ids = Array.from({ length: CAP }, () => ({ id: randomUUID() }));
  prisma.access_grants.findMany.mockResolvedValue(ids);
  prisma.access_grant_revocations.findMany.mockResolvedValue(
    ids.map((g) => ({ grant_id: g.id })),
  );
  prisma.$queryRaw.mockResolvedValue(remaining);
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
  const sessions = () => prisma.items.find((i) => i.kind === 'SESSIONS');
  return { store, prisma, fence, now, sessions };
}

describe('FR-013 exit fence decides on an authoritative live-grant count (INV-TRUTH-004)', () => {
  beforeEach(() => jest.mocked(revokeAllUserSessions).mockClear());

  it('FR-013 keeps sessions when the database counts a live unrevoked grant beyond a capped prefix of revoked ones', async () => {
    const { store, prisma, fence, now, sessions } = setup([{ remaining: 1n }]);
    const result = await runExitFence(prisma as never, fence, now, () => store);
    expect(result.items.SESSIONS).toBe('DONE');
    expect(sessions()?.detail).toBe('OTHER_SCHOOL_GRANTS_REMAIN');
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
    const [sql, ...values] = prisma.$queryRaw.mock.calls[0] as [
      TemplateStringsArray,
      ...unknown[],
    ];
    const text = sql.join('?');
    expect(text).toMatch(/g\.tenant_id = \?::uuid/);
    expect(text).toMatch(/g\.principal_id = \?::uuid/);
    expect(text).toMatch(/NOT EXISTS/);
    expect(text).toMatch(/r\.tenant_id = \?::uuid/);
    expect(values).toEqual([T1, TEACHER, now, T1]);
  });

  it('FR-013 revokes sessions only when the database count is zero', async () => {
    const { store, prisma, fence, now, sessions } = setup([{ remaining: 0n }]);
    await runExitFence(prisma as never, fence, now, () => store);
    expect(sessions()?.detail).toBe('SESSIONS_REVOKED');
    expect(revokeAllUserSessions).toHaveBeenCalledTimes(1);
  });

  it('FR-013 fails closed when the count is unavailable: the item fails for retry and nothing is decided', async () => {
    const { store, prisma, fence, now, sessions } = setup([]);
    const result = await runExitFence(prisma as never, fence, now, () => store);
    expect(result.items.SESSIONS).toBe('FAILED');
    expect(sessions()?.detail).toBe('RETRY');
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
  });
});
