/**
 * Feature 96 FR-014..FR-016: the guards that only show at the query or the call,
 * on recording doubles, and the two skips of an incomplete or unplaced school.
 * The guards with an effect on stored rows are in guards.repo-contract.test.ts.
 */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { AuditService } from '../audit/audit.service';
import { taughtByStaffWithMembers } from '../common/student-taught-by-staff.helper';
import { EnrollmentWriteScopeGuard } from '../enrollments/enrollment-write-scope.guard';
import { writeEnrolmentExit } from '../enrollments/enrolment-exit-write.helper';
import {
  DAY,
  fakeDb,
  prismaDouble,
  SCHOOL,
  type FakeStore,
} from './enrolment-read-fake.spec-helper';
import { loadMembershipFacts } from './membership-facts.helper';
import { withMembershipClasses } from './student-list.helper';

const placed: FakeStore = {
  memberships: [{ id: 'm1', learner: 'l1', cohort: 'linked' }],
  links: { linked: 's1' },
};

describe('FR-016 student list predicates', () => {
  it('F4 the page learners and their legacy rows are read inside the school', async () => {
    const fakes = fakeDb(placed);
    fakes.students.findMany.mockResolvedValue([
      { id: 'l1', organization_id: 'o1' },
    ] as { id: string }[]);
    await withMembershipClasses(prismaDouble(fakes), 't1', [{ id: 'l1' }]);
    expect(fakes.students.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { tenant_id: 't1', id: { in: ['l1'] } },
      }),
    );
    expect(fakes.student_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          students: { tenant_id: 't1', organization_id: 'o1' },
        }),
      }),
    );
  });

  it('F6 a school with no placed or ended membership leaves the page as read', async () => {
    const fakes = fakeDb({ ...placed, links: {} });
    fakes.students.findMany.mockResolvedValue([
      { id: 'l1', organization_id: 'o1' },
    ] as { id: string }[]);
    const rows = [{ id: 'l1', student_enrollments: [{ id: 'stored' }] }];
    await expect(
      withMembershipClasses(prismaDouble(fakes), 't1', rows),
    ).resolves.toBe(rows);
    expect(fakes.student_enrollments.findMany).not.toHaveBeenCalled();
  });
});

describe('FR-015 incomplete membership', () => {
  it('F6 a membership whose calendar is not in the school is nowhere', async () => {
    const fakes = fakeDb(placed);
    fakes.academic_calendar_versions.findMany.mockResolvedValue([]);
    await expect(
      loadMembershipFacts(prismaDouble(fakes), SCHOOL),
    ).resolves.toEqual({ superseded: [], placed: [], unplaced: [] });
  });
});

/** A withdrawal client whose reads find nothing to end. */
function exitClient() {
  return {
    $executeRaw: jest.fn(),
    enrolment_memberships: { findMany: jest.fn().mockResolvedValue([]) },
    enrolment_membership_ends: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({
        id: 'end-1',
        membership_id: 'm1',
        effective_at: DAY('2026-03-02'),
        created_at: DAY('2026-03-02'),
        closed_bed_ids: [],
        closed_transport_ids: [],
      }),
    },
    academic_calendar_versions: { findMany: jest.fn().mockResolvedValue([]) },
    cohort_section_link_versions: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    class_sections: { findMany: jest.fn().mockResolvedValue([]) },
    student_enrollments: {
      findFirst: jest.fn().mockResolvedValue({ academic_year_id: 'y1' }),
      count: jest.fn().mockResolvedValue(1),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    enrolment_exits: {
      create: jest.fn().mockResolvedValue({ id: 'x1' }),
    },
    membership_end_events: { createMany: jest.fn() },
  };
}

async function withdraw(
  tx: ReturnType<typeof exitClient>,
  store?: 'membership',
) {
  const db = prismaDouble(tx);
  const audit = new AuditService(db);
  jest.spyOn(audit, 'logAwait').mockResolvedValue();
  await writeEnrolmentExit(db, audit, {
    ctx: {
      tenantId: 't1',
      organizationId: 'o1',
      enrolmentId: store ? 'm1' : 'e1',
      studentId: 'l1',
      actorId: 'a1',
      ...(store ? { store } : {}),
    },
    dto: {
      effective_at: '2026-03-02T09:00:00.000Z',
      reason_code: 'VOLUNTARY',
      intent_id: 'i1',
    },
    digest: 'd1',
    effectiveAt: DAY('2026-03-02'),
    effectiveDay: DAY('2026-03-02'),
    now: DAY('2026-03-02'),
  });
}

const firstCall = (mock: jest.Mock) => mock.mock.invocationCallOrder[0];

describe('FR-014 one end decision per learner at a time', () => {
  const lock = expect.objectContaining({
    values: ['enrolment-membership-end:t1:l1'],
  });

  it('F5 a membership withdrawal locks the learner before it reads any end', async () => {
    const tx = exitClient();
    await withdraw(tx, 'membership');
    expect(tx.$executeRaw).toHaveBeenCalledWith(lock);
    expect(firstCall(tx.$executeRaw)).toBeLessThan(
      firstCall(tx.enrolment_membership_ends.findFirst),
    );
  });

  it('F5 a legacy withdrawal locks the learner before it reads what to end', async () => {
    const tx = exitClient();
    // Its earlier reads decide beds and seats; the lock guards the end facts.
    await withdraw(tx);
    expect(tx.$executeRaw).toHaveBeenCalledWith(lock);
    const lastRead =
      tx.enrolment_memberships.findMany.mock.invocationCallOrder.at(-1);
    expect(firstCall(tx.$executeRaw)).toBeLessThan(Number(lastRead));
  });
});

describe('FR-016 teaching relationship', () => {
  it('F5 only a member placed in a current year is taught or supersedes', async () => {
    const fakes = {
      ...fakeDb({
        memberships: [
          { id: 'm1', learner: 'past', cohort: 'linked' },
          { id: 'm2', learner: 'now', cohort: 'linked' },
        ],
        links: { linked: 's1' },
      }),
      academic_years: { findMany: jest.fn().mockResolvedValue([{ id: 'y2' }]) },
    };
    fakes.enrolment_memberships.findMany.mockResolvedValue(
      [
        ['m1', 'past', 'cal'],
        ['m2', 'now', 'cal-now'],
      ].map(([id, learner_id, calendar_version_id]) => ({
        id,
        learner_id,
        cohort_version_id: 'linked',
        calendar_version_id,
        effective_from: DAY('2026-01-05'),
      })),
    );
    fakes.academic_calendar_versions.findMany.mockResolvedValue([
      { id: 'cal', academic_year_id: 'y1' },
      { id: 'cal-now', academic_year_id: 'y2' },
    ]);
    await expect(
      taughtByStaffWithMembers(prismaDouble(fakes), 't1', 'staff-1', 'o1'),
    ).resolves.toMatchObject({
      OR: [
        { AND: [expect.anything(), { id: { notIn: ['now'] } }] },
        { organization_id: 'o1', id: { in: ['now'] } },
      ],
    });
  });
});

describe('FR-016 withdraw route, membership learner scope', () => {
  const ID = '11111111-1111-4111-8111-111111111111';
  const withdrawHandler = { withdraw: () => undefined }.withdraw;

  it('F5 refuses a membership of a removed learner', async () => {
    const fakes = {
      enrolment_memberships: {
        findFirst: jest.fn().mockResolvedValue({
          id: ID,
          organization_id: 'o1',
          learner_id: 'l1',
        }),
      },
      student_enrollments: { count: jest.fn().mockResolvedValue(0) },
      // The learner count is zero: removed, or outside the caller's schools.
      students: { count: jest.fn().mockResolvedValue(0) },
    };
    class Controller {}
    const context = new ExecutionContextHost(
      [
        {
          params: { id: ID },
          user: { sub: 'a1', tenant_id: 't1' },
          organizationScope: { tenantWide: false, organizationIds: ['o1'] },
        },
      ],
      Controller,
      withdrawHandler,
    );
    await expect(
      new EnrollmentWriteScopeGuard(prismaDouble(fakes)).canActivate(context),
    ).rejects.toMatchObject({ status: 404 });
    expect(fakes.students.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: { in: ['l1'] },
          tenant_id: 't1',
          deleted_at: null,
        }),
      }),
    );
  });
});
