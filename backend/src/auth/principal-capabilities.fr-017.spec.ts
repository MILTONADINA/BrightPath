import { randomUUID } from 'node:crypto';
import { EXIT_WORK_ITEM_KINDS } from '../common/capabilities/principal-capabilities.capabilities';
import {
  EXIT_ITEM_INITIAL_STATE,
  exitDisposition,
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
  liveFor,
} from './principal-capabilities.spec-helper';

jest.mock('./session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn().mockResolvedValue({ count: 1 }),
}));

/** FR-017: at exit, specified access goes at the next boundary; payslip access and payroll recovery stay; items report separately. */
describe('FR-017 exit keeps payslip access and reports each work item separately', () => {
  const now = new Date();
  const fenceFor = (prisma: ReturnType<typeof exitPrisma>) => {
    const fence = {
      id: randomUUID(),
      tenant_id: T1,
      organization_id: SCHOOL_A,
      principal_id: TEACHER,
      created_by: ADMIN,
      effective_at: new Date(now.getTime() - 1),
    };
    for (const kind of EXIT_WORK_ITEM_KINDS)
      prisma.items.push({
        fence_id: fence.id,
        tenant_id: T1,
        organization_id: SCHOOL_A,
        kind,
        state: EXIT_ITEM_INITIAL_STATE[kind],
      });
    return fence;
  };

  it('classifies grants: payslip-only kept, mixed narrowed, others revoked', () => {
    expect(
      exitDisposition(grant({ operations: ['payroll.payslip.read-own'] })),
    ).toBe('KEEP');
    expect(
      exitDisposition(
        grant({
          operations: ['payroll.payslip.read-own', 'access.grant.read'],
        }),
      ),
    ).toBe('NARROW');
    expect(exitDisposition(grant({ operations: ['access.grant.read'] }))).toBe(
      'REVOKE',
    );
  });

  it('a mixed grant keeps only payslip and payroll-recovery access after the exit', async () => {
    const mixed = grant({
      principal_id: TEACHER,
      operations: [
        'access.grant.read',
        'payroll.payslip.read-own',
        'payroll.recovery',
      ],
    });
    const store = new MemoryGrantStore([mixed]);
    const prisma = exitPrisma(store);
    await runExitFence(prisma as never, fenceFor(prisma), now, () => store);
    const live = liveFor(store, TEACHER, new Date(now.getTime() + 1));
    expect(live).toHaveLength(1);
    expect(live[0].operations.sort()).toEqual([
      'payroll.payslip.read-own',
      'payroll.recovery',
    ]);
    expect(live[0].parent_grant_id).toBe(mixed.id);
  });

  it('reports every work item with its own state', async () => {
    const store = new MemoryGrantStore([grant({ principal_id: TEACHER })]);
    const prisma = exitPrisma(store);
    const result = await runExitFence(
      prisma as never,
      fenceFor(prisma),
      now,
      () => store,
    );
    expect(result.items).toEqual({
      GRANTS: 'DONE',
      SESSIONS: 'DONE',
      ASSETS: 'OPEN_ELSEWHERE',
      HANDOVER: 'OPEN_ELSEWHERE',
      RETENTION: 'OPEN_ELSEWHERE',
      PAYROLL_RECOVERY: 'PRESERVED',
    });
  });

  it('an interrupted grants item fails alone; sessions wait for it and the rest keep their own states', async () => {
    const store = new MemoryGrantStore([grant({ principal_id: TEACHER })]);
    jest
      .spyOn(store, 'findLiveGrants')
      .mockRejectedValueOnce(new Error('interrupted'));
    const prisma = exitPrisma(store);
    const fence = fenceFor(prisma);
    const result = await runExitFence(prisma as never, fence, now, () => store);
    expect(result.items.GRANTS).toBe('FAILED');
    expect(result.items.SESSIONS).toBe('PENDING');
    expect(result.items.PAYROLL_RECOVERY).toBe('PRESERVED');
    const resumed = await runExitFence(
      prisma as never,
      fence,
      now,
      () => store,
    );
    expect(resumed.items.GRANTS).toBe('DONE');
    expect(resumed.items.SESSIONS).toBe('DONE');
  });
});
