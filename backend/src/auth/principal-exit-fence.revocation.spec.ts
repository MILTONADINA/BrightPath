import { Logger } from '@nestjs/common';
import {
  ADMIN,
  at,
  NOW,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { EXIT_PRESERVED_OPERATIONS } from '../common/capabilities/principal-capabilities.capabilities';
import { runExitFence } from './principal-exit-fence.helper';
import { createPrismaGrantStore } from './principal-grant.store';
import { revokeAllUserSessions } from './session-tracking.helper';

jest.mock('./session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn(() => Promise.resolve()),
}));

/**
 * feature-30 FR-013, FR-036: an exit removes access. It never stops at a
 * ceiling, leaves no scheduled grant behind, and one part failing does not
 * keep the rest alive.
 */
const fence = {
  id: '40000000-0000-4000-8000-000000000001',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  principal_id: PERSON,
  created_by: ADMIN,
  effective_at: NOW,
};
const PRESERVED = [...EXIT_PRESERVED_OPERATIONS][0];

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
beforeEach(() => jest.mocked(revokeAllUserSessions).mockClear());

/** A school exit of PERSON with its two acted-on work items. */
function exit() {
  const w = world();
  const items = ['GRANTS', 'SESSIONS'].map((kind) => ({
    kind,
    state: 'PENDING',
    detail: '',
  }));
  let remaining = 0n;
  const clock = w.db.$queryRaw.getMockImplementation();
  // A tagged template here is the count of the leaver's unrevoked grants.
  w.db.$queryRaw.mockImplementation((query) =>
    Array.isArray(query)
      ? Promise.resolve([{ remaining }])
      : Reflect.apply(clock ?? (() => []), undefined, [query]),
  );
  Object.assign(w.db, {
    access_exit_work_items: {
      findMany: jest.fn(() => Promise.resolve(items.map((i) => ({ ...i })))),
      updateMany: jest.fn(
        ({ where, data }: { where: { kind: string }; data: object }) => {
          for (const item of items)
            if (item.kind === where.kind) Object.assign(item, data);
          return Promise.resolve({ count: 1 });
        },
      ),
    },
  });
  return {
    ...w,
    item: (kind: string) => items.find((i) => i.kind === kind),
    keeps: (count: bigint) => {
      remaining = count;
    },
    run: () => runExitFence(w.tx, fence, NOW),
    liveAt: async (when: Date) =>
      (
        await createPrismaGrantStore(w.tx).findLiveGrantSet({
          tenantId: TENANT,
          principalId: PERSON,
          organizationId: SCHOOL,
          at: when,
        })
      ).grants,
  };
}
const teacher = (over: object = {}) => ({
  role: 'teacher',
  principal_id: PERSON,
  ...over,
});

describe('a scheduled grant and the exit (FR-013)', () => {
  it('ends a grant that has not started, so it never becomes live', async () => {
    const x = exit();
    const later = x.seed(
      teacher({ effective_from: at(10), effective_to: null }),
    );
    const result = await x.run();
    expect(result.items.GRANTS).toBe('DONE');
    expect(later.status).toBe('REVOKED');
    expect(await x.liveAt(at(11))).toEqual([]);
  });

  it('keeps the start of what a scheduled grant preserves', async () => {
    const x = exit();
    const mixed = x.seed(
      teacher({
        role: null,
        operations: ['access.grant.read', PRESERVED],
        effective_from: at(10),
        effective_to: null,
      }),
    );
    expect((await x.run()).items.GRANTS).toBe('DONE');
    expect(mixed.status).toBe('SUPERSEDED');
    expect(await x.liveAt(at(1))).toEqual([]);
    expect(await x.liveAt(at(11))).toEqual([
      expect.objectContaining({
        operations: [PRESERVED],
        effective_from: at(10),
      }),
    ]);
  });

  it('is not done while a grant it had to end is still there', async () => {
    const x = exit();
    const stuck = x.seed(teacher());
    // The write reports success and changes nothing.
    x.updateMany.mockImplementationOnce(() => Promise.resolve({ count: 1 }));
    const result = await x.run();
    expect(stuck.status).toBe('ACTIVE');
    expect(result.items.GRANTS).toBe('FAILED');
  });
});

describe('an exit never refuses at a ceiling (FR-036)', () => {
  it('ends all of 1001 unended nominations in one run', async () => {
    const x = exit();
    for (let index = 0; index < 1001; index++)
      x.nominated({
        id: `a0000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
        version: 1,
      });
    const result = await x.run();
    expect(result.items.GRANTS).toBe('DONE');
    expect(x.item('GRANTS')?.detail).toBe('FENCED_1001');
    expect(x.db.access_grant_revocations.rows).toHaveLength(1001);
  });
});

describe('a nomination that cannot be ended (FR-013)', () => {
  function failing() {
    const x = exit();
    x.nominated({ version: 1 });
    const role = x.seed(teacher());
    x.db.access_grant_revocations.create.mockImplementation(() =>
      Promise.reject(new Error('database unavailable')),
    );
    // The nomination is still counted as an unrevoked grant.
    x.keeps(1n);
    return { x, role };
  }

  it('does not keep the other grants alive, and says so', async () => {
    const { x, role } = failing();
    const result = await x.run();
    expect(role.status).toBe('REVOKED');
    expect(result.items.GRANTS).toBe('FAILED');
    expect(x.item('GRANTS')?.detail).toBe('RETRY');
  });

  it('does not keep the sessions alive', async () => {
    const { x } = failing();
    const result = await x.run();
    expect(revokeAllUserSessions).toHaveBeenCalledTimes(1);
    expect(result.items.SESSIONS).toBe('DONE');
    expect(x.item('SESSIONS')?.detail).toBe('SESSIONS_REVOKED');
  });

  it('keeps the sessions of one employed elsewhere when all ended', async () => {
    const x = exit();
    x.seed(teacher());
    x.keeps(1n);
    await x.run();
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
  });
});

describe('the exit transactions (FR-036)', () => {
  it('gives the removal steps a long timeout and the sessions step none', async () => {
    const x = exit();
    x.seed(teacher());
    const options: unknown[] = [];
    Object.assign(x.db, {
      $transaction: jest.fn(
        (fn: (tx: unknown) => Promise<void>, option?: unknown) => {
          options.push(option);
          return fn(x.db);
        },
      ),
    });
    await x.run();
    expect(options).toEqual([
      { timeout: 60_000 },
      { timeout: 60_000 },
      undefined,
    ]);
  });
});
