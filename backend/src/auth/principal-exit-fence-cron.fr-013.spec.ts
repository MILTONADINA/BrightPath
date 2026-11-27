import { randomUUID } from 'node:crypto';
import { EXIT_WORK_ITEM_KINDS } from '../common/capabilities/principal-capabilities.capabilities';
import { EXIT_ITEM_INITIAL_STATE } from './principal-exit-fence.helper';
import { PrincipalAccessAdminService } from './principal-access-admin.service';
import {
  EXIT_FENCE_BATCH,
  PrincipalExitFenceCronController,
} from './principal-exit-fence-cron.controller';
import { exitPrisma } from './principal-capabilities.issue.spec-helper';
import {
  ADMIN,
  HOUR,
  MemoryGrantStore,
  NOW,
  SCHOOL_A,
  T1,
  TEACHER,
  adminGrant,
  grant,
  liveFor,
} from './principal-capabilities.spec-helper';
import { type GrantStore } from './principal-grant.store';

let mockStore: GrantStore | undefined;
jest.mock('./principal-grant.store', () => ({
  ...jest.requireActual('./principal-grant.store'),
  createPrismaGrantStore: () => mockStore,
}));
jest.mock('./session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn().mockResolvedValue({ count: 1 }),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { revokeAllUserSessions } = require('./session-tracking.helper') as {
  revokeAllUserSessions: jest.Mock;
};

type Fence = {
  id: string;
  tenant_id: string;
  organization_id: string;
  principal_id: string;
  created_by: string;
  effective_at: Date;
  status: string;
};

/** Service over the in-memory grant store, with a fence table that applies the due predicate. */
function harness(store: MemoryGrantStore) {
  mockStore = store;
  const prisma = exitPrisma(store);
  const fences: Fence[] = [];
  const match = (f: Fence, where: Record<string, unknown>) =>
    Object.entries(where).every(
      ([k, v]) => (f as unknown as Record<string, unknown>)[k] === v,
    );
  Object.assign(prisma, {
    access_exit_fences: {
      findMany: jest.fn(
        ({
          where,
        }: {
          where: { status: string; effective_at: { lte: Date } };
        }) =>
          Promise.resolve(
            fences.filter(
              (f) =>
                f.status === where.status &&
                f.effective_at <= where.effective_at.lte,
            ),
          ),
      ),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hits = fences.filter((f) => match(f, where));
          hits.forEach((f) => Object.assign(f, data));
          return Promise.resolve({ count: hits.length });
        },
      ),
    },
  });
  const service = new PrincipalAccessAdminService(
    prisma as never,
    { store: () => store } as never,
  );
  const schedule = (effectiveAt: Date) => {
    const fence: Fence = {
      id: randomUUID(),
      tenant_id: T1,
      organization_id: SCHOOL_A,
      principal_id: TEACHER,
      created_by: ADMIN,
      effective_at: effectiveAt,
      status: 'SCHEDULED',
    };
    fences.push(fence);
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
  };
  return { service, prisma, fences, schedule };
}

/** FR-013: the scheduled exit job fences grants and sessions at the effective boundary, once, and resumes. */
describe('FR-013 scheduled exit fence cron', () => {
  beforeEach(() => revokeAllUserSessions.mockClear());

  it('the cron route runs the due fences in one bounded batch and returns per-fence, per-item states', async () => {
    const report = {
      ran: 1,
      fences: [
        { fence_id: randomUUID(), due: true, items: { GRANTS: 'DONE' } },
      ],
    };
    const admin = { runDueExitFences: jest.fn().mockResolvedValue(report) };
    const controller = new PrincipalExitFenceCronController(admin as never);
    await expect(controller.run()).resolves.toEqual({ ok: true, ...report });
    expect(admin.runDueExitFences).toHaveBeenCalledWith(
      expect.any(Date),
      EXIT_FENCE_BATCH,
    );
    expect(EXIT_FENCE_BATCH).toBeLessThanOrEqual(100);
  });

  it('a fence is not run before its boundary and is run once the boundary passes', async () => {
    const teacherGrant = grant({ principal_id: TEACHER });
    const store = new MemoryGrantStore([adminGrant(), teacherGrant]);
    const { service, fences, schedule } = harness(store);
    schedule(new Date(NOW.getTime() + HOUR));

    expect(await service.runDueExitFences(NOW, 50)).toEqual({
      ran: 0,
      fences: [],
    });
    expect(teacherGrant.status).toBe('ACTIVE');

    const after = new Date(NOW.getTime() + 2 * HOUR);
    const report = await service.runDueExitFences(after, 50);
    expect(report.ran).toBe(1);
    expect(report.fences[0].items).toEqual({
      GRANTS: 'DONE',
      SESSIONS: 'DONE',
      ASSETS: 'OPEN_ELSEWHERE',
      HANDOVER: 'OPEN_ELSEWHERE',
      RETENTION: 'OPEN_ELSEWHERE',
      PAYROLL_RECOVERY: 'PRESERVED',
    });
    expect(teacherGrant.status).toBe('REVOKED');
    expect(fences[0].status).toBe('FENCED');
    expect(revokeAllUserSessions).toHaveBeenCalledTimes(1);
    // The principal and the grant history remain.
    expect(store.grants).toContain(teacherGrant);
  });

  it('a second run is idempotent: nothing is fenced or revoked twice', async () => {
    const store = new MemoryGrantStore([
      adminGrant(),
      grant({ principal_id: TEACHER }),
    ]);
    const { service, fences, schedule } = harness(store);
    schedule(new Date(NOW.getTime() - HOUR));
    await service.runDueExitFences(NOW, 50);
    expect(await service.runDueExitFences(NOW, 50)).toEqual({
      ran: 0,
      fences: [],
    });
    // Even if the fence were picked up again, completed items do not re-run.
    fences[0].status = 'SCHEDULED';
    await service.runDueExitFences(NOW, 50);
    expect(store.events.filter((e) => e.kind === 'REVOKED')).toHaveLength(1);
    expect(revokeAllUserSessions).toHaveBeenCalledTimes(1);
  });

  it('an interruption resumes on the next run, item by item', async () => {
    const teacherGrant = grant({ principal_id: TEACHER });
    const store = new MemoryGrantStore([adminGrant(), teacherGrant]);
    const real = store.findLiveGrants.bind(store);
    let interrupted = false;
    jest.spyOn(store, 'findLiveGrants').mockImplementation(async (input) => {
      if (input.principalId === TEACHER && !interrupted) {
        interrupted = true;
        throw new Error('interrupted');
      }
      return real(input);
    });
    const { service, fences, schedule } = harness(store);
    schedule(new Date(NOW.getTime() - HOUR));

    const first = await service.runDueExitFences(NOW, 50);
    expect(first.fences[0].items.GRANTS).toBe('FAILED');
    expect(first.fences[0].items.SESSIONS).toBe('PENDING');
    expect(fences[0].status).toBe('SCHEDULED');
    expect(revokeAllUserSessions).not.toHaveBeenCalled();

    const second = await service.runDueExitFences(NOW, 50);
    expect(second.fences[0].items.GRANTS).toBe('DONE');
    expect(second.fences[0].items.SESSIONS).toBe('DONE');
    expect(fences[0].status).toBe('FENCED');
    expect(liveFor(store, TEACHER, NOW)).toHaveLength(0);
    expect(store.events.filter((e) => e.kind === 'REVOKED')).toHaveLength(1);
  });

  it('a fence whose creator lost fence authority is held for attention, not run', async () => {
    const teacherGrant = grant({ principal_id: TEACHER });
    const store = new MemoryGrantStore([teacherGrant]);
    const { service, fences, schedule } = harness(store);
    schedule(new Date(NOW.getTime() - HOUR));
    await service.runDueExitFences(NOW, 50);
    expect(fences[0].status).toBe('ATTENTION');
    expect(teacherGrant.status).toBe('ACTIVE');
  });
});
