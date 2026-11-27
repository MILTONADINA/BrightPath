import { randomUUID } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { EXIT_WORK_ITEM_KINDS } from '../common/capabilities/principal-capabilities.capabilities';
import {
  EXIT_ITEM_INITIAL_STATE,
  runExitFence,
} from './principal-exit-fence.helper';
import { listExitFences, readExitFence } from './principal-exit-read.helper';
import { exitPrisma } from './principal-capabilities.issue.spec-helper';
import {
  ADMIN,
  HOUR,
  MemoryGrantStore,
  NOW,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  T2,
  TEACHER,
  grant,
  liveFor,
} from './principal-capabilities.spec-helper';

jest.mock('./session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn().mockResolvedValue({ count: 1 }),
}));

type Row = Record<string, unknown>;

/** Applies equality, `in` and `gt` predicates the way the read helper uses them. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([k, v]) => {
    if (v && typeof v === 'object' && 'in' in (v as Row))
      return (v as { in: unknown[] }).in.includes(row[k]);
    if (v && typeof v === 'object' && 'gt' in (v as Row))
      return String(row[k]) > String((v as { gt: string }).gt);
    return row[k] === v;
  });
}

function readPrisma(store: MemoryGrantStore) {
  const prisma = exitPrisma(store);
  const fences: Row[] = [];
  const fenceTable = {
    findFirst: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(fences.find((f) => matches(f, where)) ?? null),
    ),
    findMany: jest.fn(({ where, take }: { where: Row; take: number }) =>
      Promise.resolve(
        fences
          .filter((f) => matches(f, where))
          .sort((a, b) => String(a.id).localeCompare(String(b.id)))
          .slice(0, take),
      ),
    ),
  };
  const items = prisma.access_exit_work_items;
  const findItems = items.findMany;
  items.findMany = jest.fn((args: { where: Row }) =>
    Promise.resolve(prisma.items.filter((r) => matches(r, args.where))),
  ) as unknown as typeof findItems;
  Object.assign(prisma, { access_exit_fences: fenceTable });
  const seed = (overrides: Row = {}) => {
    const fence = {
      id: randomUUID(),
      tenant_id: T1,
      organization_id: SCHOOL_A,
      principal_id: TEACHER,
      created_by: ADMIN,
      effective_at: new Date(NOW.getTime() - HOUR),
      status: 'SCHEDULED',
      created_at: NOW,
      updated_at: NOW,
      ...overrides,
    };
    fences.push(fence);
    for (const kind of EXIT_WORK_ITEM_KINDS) {
      prisma.items.push({
        fence_id: fence.id,
        tenant_id: fence.tenant_id,
        organization_id: fence.organization_id,
        kind,
        state: EXIT_ITEM_INITIAL_STATE[kind],
        detail: null,
        updated_at: NOW,
      });
    }
    return fence;
  };
  return { prisma, fenceTable, seed };
}

/** FR-017: the exit checklist reports each work item separately and keeps payslip and payroll recovery. */
describe('FR-017 exit checklist read', () => {
  it('reports every work item separately, in checklist order, each with its own state', async () => {
    const store = new MemoryGrantStore([grant({ principal_id: TEACHER })]);
    const { prisma, seed } = readPrisma(store);
    const fence = seed();
    const view = await readExitFence(
      prisma as never,
      { tenantId: T1, organizationId: SCHOOL_A },
      fence.id,
    );
    expect(view.items.map((i) => i.kind)).toEqual([...EXIT_WORK_ITEM_KINDS]);
    expect(
      Object.fromEntries(view.items.map((i) => [i.kind, i.state])),
    ).toEqual({
      GRANTS: 'PENDING',
      SESSIONS: 'PENDING',
      ASSETS: 'OPEN_ELSEWHERE',
      HANDOVER: 'OPEN_ELSEWHERE',
      RETENTION: 'OPEN_ELSEWHERE',
      PAYROLL_RECOVERY: 'PRESERVED',
    });
  });

  it('after the fence runs, payslip read-own stays live and payroll recovery stays PRESERVED', async () => {
    const mixed = grant({
      principal_id: TEACHER,
      operations: [
        'access.grant.read',
        'payroll.payslip.read-own',
        'payroll.recovery',
      ],
    });
    const store = new MemoryGrantStore([mixed]);
    const { prisma, seed } = readPrisma(store);
    const fence = seed();
    await runExitFence(prisma as never, fence as never, NOW, () => store);
    const view = await readExitFence(
      prisma as never,
      { tenantId: T1, organizationId: SCHOOL_A },
      fence.id,
    );
    const state = Object.fromEntries(view.items.map((i) => [i.kind, i.state]));
    expect(state.GRANTS).toBe('DONE');
    expect(state.PAYROLL_RECOVERY).toBe('PRESERVED');
    const live = liveFor(store, TEACHER, new Date(NOW.getTime() + 1));
    expect(live.flatMap((g) => g.operations).sort()).toEqual([
      'payroll.payslip.read-own',
      'payroll.recovery',
    ]);
  });

  it('a fence at another school or tenant is a non-disclosing 404', async () => {
    const store = new MemoryGrantStore([]);
    const { prisma, seed } = readPrisma(store);
    const fence = seed();
    for (const scope of [
      { tenantId: T1, organizationId: SCHOOL_B },
      { tenantId: T2, organizationId: SCHOOL_A },
    ]) {
      const read = readExitFence(prisma as never, scope, fence.id);
      await expect(read).rejects.toBeInstanceOf(DomainException);
      await expect(read).rejects.toMatchObject({
        code: ErrorCode.ACCESS_EXIT_NOT_FOUND,
      });
    }
    const missing = readExitFence(
      prisma as never,
      { tenantId: T1, organizationId: SCHOOL_A },
      randomUUID(),
    );
    await expect(missing).rejects.toMatchObject({
      code: ErrorCode.ACCESS_EXIT_NOT_FOUND,
    });
  });

  it('every read carries the tenant and school predicates', async () => {
    const store = new MemoryGrantStore([]);
    const { prisma, fenceTable, seed } = readPrisma(store);
    const fence = seed();
    await readExitFence(
      prisma as never,
      { tenantId: T1, organizationId: SCHOOL_A },
      fence.id,
    );
    await listExitFences(
      prisma as never,
      { tenantId: T1, organizationId: SCHOOL_A },
      {},
    );
    for (const call of [
      ...fenceTable.findFirst.mock.calls,
      ...fenceTable.findMany.mock.calls,
    ]) {
      expect(call[0].where).toMatchObject({
        tenant_id: T1,
        organization_id: SCHOOL_A,
      });
    }
    for (const call of (prisma.access_exit_work_items.findMany as jest.Mock)
      .mock.calls) {
      expect(call[0].where).toMatchObject({
        tenant_id: T1,
        organization_id: SCHOOL_A,
      });
    }
  });

  it('lists only this school, keyset-paged with a default of 25 and at most 100', async () => {
    const store = new MemoryGrantStore([]);
    const { prisma, fenceTable, seed } = readPrisma(store);
    for (let i = 0; i < 3; i += 1) seed();
    seed({ organization_id: SCHOOL_B });
    const page = await listExitFences(
      prisma as never,
      { tenantId: T1, organizationId: SCHOOL_A },
      { limit: 2 },
    );
    expect(page.items).toHaveLength(2);
    expect(
      page.items.every(
        (f) =>
          f.organization_id === SCHOOL_A &&
          f.items.length === EXIT_WORK_ITEM_KINDS.length,
      ),
    ).toBe(true);
    const next = await listExitFences(
      prisma as never,
      { tenantId: T1, organizationId: SCHOOL_A },
      { cursor: page.next_cursor ?? undefined },
    );
    expect(next.items).toHaveLength(1);
    expect(next.next_cursor).toBeNull();
    await listExitFences(
      prisma as never,
      { tenantId: T1, organizationId: SCHOOL_A },
      { limit: 500 },
    );
    expect(fenceTable.findMany.mock.calls.map((c) => c[0].take)).toEqual([
      2, 25, 100,
    ]);
  });
});
