import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { WORK_LEAVE_GRANTS } from '../common/capabilities/work-and-leave.capabilities';
import { ExamsPrismaDouble } from '../exams/exams-cross-school.prisma-double.spec-helper';
import { PrincipalApprovalsListService } from './principal-approvals-list.service';
import { PrincipalApprovalsService } from './principal-approvals.service';

/**
 * feature-43 DLP-1 to DLP-6: the principal leave projection against records of
 * two tenants and two schools. The double EVALUATES each `where`, so a dropped
 * predicate observably returns another scope's record.
 */
type Scope = { tenantWide: boolean; organizationIds: string[] };

const SCHOOL_A: Scope = {
  tenantWide: false,
  organizationIds: ['t1-school-a'],
};
const TENANT_WIDE: Scope = { tenantWide: true, organizationIds: [] };

const leave = (
  id: string,
  staffId: string,
  tenantId = 't1',
  organizationId = 't1-school-a',
  overrides: Record<string, unknown> = {},
) => ({
  id,
  staff_id: staffId,
  tenant_id: tenantId,
  organization_id: organizationId,
  category: 'institution-category',
  provenance: 'NATIVE',
  policy_version_id: 'policy-1',
  state: 'REQUESTED',
  reason: 'protected-reason',
  start_date: new Date('2026-12-22'),
  end_date: new Date('2026-12-23'),
  created_at: new Date('2026-12-21'),
  ...overrides,
});

const person = (
  id: string,
  tenantId = 't1',
  organizationId = 't1-school-a',
  deletedAt: Date | null = null,
) => ({
  id,
  tenant_id: tenantId,
  organization_id: organizationId,
  deleted_at: deletedAt,
  profiles: { full_name: `name of ${id}` },
});

/** Both services wired by Nest, so the Prisma double needs no cast. */
async function services(prisma: object, grants: { scopeFor: jest.Mock }) {
  const module = await Test.createTestingModule({
    providers: [
      PrincipalApprovalsListService,
      PrincipalApprovalsService,
      { provide: PrismaService, useValue: prisma },
      { provide: WORK_LEAVE_GRANTS, useValue: grants },
    ],
  }).compile();
  return {
    list: module.get(PrincipalApprovalsListService),
    counts: module.get(PrincipalApprovalsService),
  };
}

function world(
  leaveRows: ReturnType<typeof leave>[],
  staffRows: ReturnType<typeof person>[] = [],
  grant: Scope = SCHOOL_A,
) {
  const double = new ExamsPrismaDouble({
    profiles: [{ id: 'reader', tenant_id: 't1' }],
    leave_requests: leaveRows,
    staff_leave_requests: [],
    staff: staffRows,
  });
  const grants = { scopeFor: jest.fn().mockResolvedValue(grant) };
  return services(double.build(), grants);
}

const ids = async (w: ReturnType<typeof world>) =>
  (await (await w).list.pendingLeaveRequests('reader')).map((row) => row.id);
const count = async (w: ReturnType<typeof world>) =>
  (await (await w).counts.leaveRequestsCountForUser('reader')).count;

const otherTenant = () => [
  leave('own', 's1'),
  leave('foreign', 's2', 't2', 't1-school-a'),
];
const otherSchool = () => [
  leave('own', 's1'),
  leave('sibling', 's2', 't1', 't1-school-b'),
];

describe('J097 leave projection across two tenants and two schools', () => {
  it('lists no record of another tenant', async () => {
    expect(await ids(world(otherTenant(), [], TENANT_WIDE))).toEqual(['own']);
  });

  it('lists no record of a sibling school', async () => {
    expect(await ids(world(otherSchool()))).toEqual(['own']);
  });

  it('counts no record of another tenant', async () => {
    expect(await count(world(otherTenant(), [], TENANT_WIDE))).toBe(1);
  });

  it('counts no record of a sibling school', async () => {
    expect(await count(world(otherSchool()))).toBe(1);
  });

  it('shows no name from another tenant staff record', async () => {
    const w = await world(
      [leave('own', 'foreign-staff')],
      [person('foreign-staff', 't2')],
    );
    const [row] = await w.list.pendingLeaveRequests('reader');
    expect(row.staff).toBeNull();
  });

  it('shows no name from a staff record of another school than the leave', async () => {
    const w = await world(
      [leave('a', 's-b'), leave('b', 's-b2', 't1', 't1-school-b')],
      [person('s-b', 't1', 't1-school-b')],
      TENANT_WIDE,
    );
    const rows = await w.list.pendingLeaveRequests('reader');
    expect(rows.find((row) => row.id === 'a')?.staff).toBeNull();
  });

  it('shows no name from a removed staff record', async () => {
    const w = await world(
      [leave('own', 'gone')],
      [person('gone', 't1', 't1-school-a', new Date('2026-12-01'))],
    );
    const [row] = await w.list.pendingLeaveRequests('reader');
    expect(row.staff).toBeNull();
  });

  it.each([
    ['imported legacy', { provenance: 'LEGACY' }],
    ['unpinned policy', { policy_version_id: null }],
    ['already decided', { state: 'APPROVED' }],
  ])('neither lists nor counts an %s record', async (_label, overrides) => {
    const w = world([
      leave('own', 's1'),
      leave('other', 's2', 't1', 't1-school-a', overrides),
    ]);
    expect(await ids(w)).toEqual(['own']);
    expect(await count(w)).toBe(1);
  });

  it('keeps an appealed record pending', async () => {
    const w = world([
      leave('appeal', 's1', 't1', 't1-school-a', { state: 'APPEALED' }),
    ]);
    expect(await ids(w)).toEqual(['appeal']);
    expect(await count(w)).toBe(1);
  });

  it('returns no reason or evidence text', async () => {
    const w = await world([leave('own', 's1')], [person('s1')]);
    const rows = await w.list.pendingLeaveRequests('reader');
    expect(rows[0].reason).toBe('');
    expect(JSON.stringify(rows)).not.toContain('protected-reason');
  });

  it('returns at most 100 records and still counts all of them', async () => {
    const w = world(
      Array.from({ length: 101 }, (_, n) => leave(`l${n}`, 's1')),
    );
    expect(await ids(w)).toHaveLength(100);
    expect(await count(w)).toBe(101);
  });
});

describe('J097 aggregate pending counts', () => {
  it('counts leave in the leave grant schools, not the role schools', async () => {
    const double = new ExamsPrismaDouble({
      leave_requests: [
        leave('a1', 's1'),
        leave('b1', 's2', 't1', 't1-school-b'),
        leave('b2', 's3', 't1', 't1-school-b'),
      ],
    });
    const prisma = {
      ...double.build(),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      user_roles: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest
          .fn()
          .mockResolvedValue([{ organization_id: 't1-school-a' }]),
      },
    };
    const grants = {
      scopeFor: jest.fn().mockResolvedValue({
        tenantWide: false,
        organizationIds: ['t1-school-b'],
      }),
    };
    const { counts } = await services(prisma, grants);
    expect((await counts.countsForUser('reader')).leaveRequests).toBe(2);
  });
});
