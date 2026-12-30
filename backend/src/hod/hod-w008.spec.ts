import { GUARDS_METADATA } from '@nestjs/common/constants';
import { CommSendPermissionGuard } from '../communication/comm-send-permission.guard';
import {
  COMM_SEND_PERMISSION_KEY,
  evaluateCommSendPermission,
} from '../communication/comm-send-permission.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { HodDelegationsController } from './hod-delegations.controller';
import { HodAnnouncementsController } from './hod-announcements.controller';
import {
  assertCanVerifyGrades,
  createDelegationIdempotent,
  findAuthorizedDepartmentIds,
} from './hod-headship';
import { HodGradesService } from './hod-grades.service';
import {
  grantWorld,
  SIBLING,
  TENANT,
} from '../auth/role-grants/named-grant-route.spec-helper';
import {
  createDepartmentAnnouncement,
  listDepartmentAnnouncements,
} from './hod-announcement-write.helper';
import { announcementDepartmentScope } from '../communication/announcement-department-scope.helper';
import { subjectCreateData } from '../academic/subject-department-write.helper';

/**
 * Feature 13 FR-002: the verification capability (BP-GRADE-APPROVE-001 grant)
 * is proven in hod-grade-verify-capability.FR-002.spec.ts. This suite pins the
 * headship / delegation / school NARROWING that runs after it, so the grant
 * read is stubbed as held here and exercised for real in that spec.
 */
jest.mock('./hod-grade-verify-capability.helper', () => ({
  ...jest.requireActual<object>('./hod-grade-verify-capability.helper'),
  // The grant read answers "held"; these mocks do not apply the school
  // predicate, which the FR-002 spec's predicate-applying fake proves.
  requireGradeReviewSchools: jest.fn().mockResolvedValue(['held-school']),
}));

function pageById<Row extends { id: string }>(
  rows: Row[],
  args: {
    cursor?: { id: string };
    skip?: number;
    where: { id?: { gt?: string } };
    take: number;
  },
): Row[] {
  if (args.cursor) {
    const start = rows.findIndex((row) => row.id === args.cursor!.id);
    return rows.slice(
      start + (args.skip ?? 0),
      start + (args.skip ?? 0) + args.take,
    );
  }
  const after = args.where.id?.gt;
  const start = after ? rows.findIndex((row) => row.id === after) + 1 : 0;
  return rows.slice(start, start + args.take);
}

const prisma = () => ({
  staff: { findFirst: jest.fn() },
  departments: { findFirst: jest.fn(), findMany: jest.fn() },
  department_delegations: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
  },
  grades: { findMany: jest.fn() },
  announcements: { findMany: jest.fn() },
  announcement_department_recipients: { createMany: jest.fn() },
  user_roles: { findMany: jest.fn() },
  $queryRaw: jest.fn(),
  $transaction: jest.fn(),
});

/**
 * PENDING-MIGRATION-COVERAGE: announcement_department_recipients @ 20260817021000_w008_hod_authority_and_scoping.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: this fixture models the desired W008
 * audience contract; it is not evidence the recipient table is deployed.
 */
describe('W008 HOD authorization and scoping', () => {
  const HOD_ROWS = [{ role: 'hod', organization_id: null }];
  const TEACHER_ROWS = [{ role: 'teacher', organization_id: null }];
  const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];

  it('admits TEACHER at both delegated verify endpoints', () => {
    const pendingRoles = Reflect.getMetadata(
      ROLES_KEY,
      HodDelegationsController.prototype.findPendingGrades,
    );
    const verifyRoles = Reflect.getMetadata(
      ROLES_KEY,
      HodDelegationsController.prototype.verifyGrades,
    );
    expect(pendingRoles).toContain('teacher');
    expect(verifyRoles).toContain('teacher');
  });

  it('lets a teacher verify a grade set only for a live delegated department, reading each grade by its own school inside the granted schools', async () => {
    const db = prisma();
    db.staff.findFirst.mockResolvedValue(null);
    db.departments.findFirst.mockResolvedValue({
      id: 'dept-MATH',
      name: 'Mathematics',
      organization_id: null,
      head_of_department_id: null,
    });
    db.departments.findMany.mockImplementation(({ where }) =>
      Promise.resolve(
        where.id?.in ? [{ id: 'dept-MATH', organization_id: null }] : [],
      ),
    );
    db.department_delegations.findMany.mockImplementation(({ where }) => {
      expect(where).toEqual(
        expect.objectContaining({
          tenant_id: 'tenant-A',
          delegate_id: 'teacher-A',
          permission_key: 'verify_grades',
          is_active: true,
        }),
      );
      expect(where.AND).toHaveLength(2);
      return Promise.resolve([{ department_id: 'dept-MATH' }]);
    });
    db.grades.findMany.mockResolvedValue([
      { id: 'grade-MATH-1', subjects: { department_id: 'dept-MATH' } },
    ]);

    await assertCanVerifyGrades(
      db as never,
      ['grade-MATH-1'],
      'tenant-A',
      'teacher-A',
      ['teacher'],
      TEACHER_ROWS,
    );

    // The grades are read inside the granted schools (no existence oracle),
    // by each row's own school, or its class's where it has none.
    const held = { organization_id: { in: ['held-school'] } };
    const [[read]] = db.grades.findMany.mock.calls as [[{ where: unknown }]];
    expect(read.where).toEqual({
      deleted_at: null,
      id: { in: ['grade-MATH-1'] },
      tenant_id: 'tenant-A',
      subjects: {
        is: {
          tenant_id: 'tenant-A',
          departments: {
            is: { tenant_id: 'tenant-A', organization_id: { not: null } },
          },
        },
      },
      AND: [
        {
          OR: [
            held,
            {
              organization_id: null,
              class_sections: {
                is: { OR: [{ classes: held }, { programs: held }] },
              },
            },
          ],
        },
      ],
    });
  });

  it("shows and verifies only the reviewer's school's rows of another school's department", async () => {
    const reviewer = 'reviewer-of-the-held-school';
    // The grant read is mocked in this file: it answers this school.
    const held = 'held-school';
    const marks = [held, SIBLING].map((organization_id) => ({
      id: `mark-of-${organization_id}`,
      tenant_id: TENANT,
      organization_id,
      subjects: {
        tenant_id: TENANT,
        department_id: 'dept-moved',
        departments: { tenant_id: TENANT, organization_id: SIBLING },
      },
      class_sections: {
        classes: { organization_id },
        programs: null,
      },
      entered_by: 'a-teacher',
      verified_at: null,
      verified_by: null,
      deleted_at: null,
    }));
    const world = grantWorld({
      departments: [
        { id: 'dept-moved', tenant_id: TENANT, organization_id: SIBLING },
      ],
      grades: marks,
    });
    const roleRows = [{ role: 'principal', organization_id: held }];
    const service = new HodGradesService(
      world.db as never,
      { log: jest.fn() } as never,
    );

    const queue = await service.findPendingGrades('dept-moved', TENANT, {
      userId: reviewer,
      roles: ['principal'],
      roleRows,
    });
    expect(queue.map((row) => row.id)).toEqual([`mark-of-${held}`]);

    await expect(
      service.verifyGrades(
        [`mark-of-${SIBLING}`],
        reviewer,
        TENANT,
        ['principal'],
        roleRows,
      ),
    ).rejects.toThrow('not found');
    await service.verifyGrades(
      [`mark-of-${held}`],
      reviewer,
      TENANT,
      ['principal'],
      roleRows,
    );
    expect(marks.map((row) => row.verified_by)).toEqual([reviewer, null]);
  });

  it('preserves direct HOD verification and rejects an unrelated teacher', async () => {
    const direct = prisma();
    direct.staff.findFirst.mockResolvedValue({ id: 'staff-HOD' });
    direct.departments.findFirst.mockResolvedValue({
      id: 'dept-SCIENCE',
      name: 'Science',
      organization_id: null,
      head_of_department_id: 'staff-HOD',
    });
    direct.departments.findMany.mockResolvedValue([
      { id: 'dept-SCIENCE', organization_id: null },
    ]);
    direct.department_delegations.findMany.mockResolvedValue([]);
    direct.grades.findMany.mockResolvedValue([
      {
        id: 'grade-SCIENCE-1',
        subjects: { department_id: 'dept-SCIENCE' },
      },
    ]);
    await expect(
      assertCanVerifyGrades(
        direct as never,
        ['grade-SCIENCE-1'],
        'tenant-A',
        'hod-A',
        ['hod'],
        HOD_ROWS,
      ),
    ).resolves.toEqual(['dept-SCIENCE']);
    expect(direct.grades.findMany).toHaveBeenCalledTimes(1);

    const unrelated = prisma();
    unrelated.staff.findFirst.mockResolvedValue(null);
    unrelated.departments.findMany.mockResolvedValue([]);
    unrelated.department_delegations.findMany.mockResolvedValue([]);
    unrelated.departments.findFirst.mockResolvedValue({
      id: 'dept-FOREIGN',
      name: 'Foreign',
      organization_id: null,
      head_of_department_id: null,
    });
    unrelated.grades.findMany.mockResolvedValue([
      {
        id: 'grade-FOREIGN-1',
        subjects: { department_id: 'dept-FOREIGN' },
      },
    ]);
    await expect(
      assertCanVerifyGrades(
        unrelated as never,
        ['grade-FOREIGN-1'],
        'tenant-A',
        'teacher-B',
        ['teacher'],
        TEACHER_ROWS,
      ),
    ).rejects.toThrow('Missing delegated verify_grades permission');
    expect(unrelated.grades.findMany).toHaveBeenCalledTimes(1);
  });

  it('INV-TRUTH-004: includes a directly headed department after 100 rows', async () => {
    const db = prisma();
    const departments = Array.from({ length: 101 }, (_, index) => ({
      id: `dept-${String(index).padStart(3, '0')}`,
    }));
    db.staff.findFirst.mockResolvedValue({ id: 'staff-HOD' });
    db.departments.findMany.mockImplementation((args) =>
      Promise.resolve(pageById(departments, args)),
    );
    db.department_delegations.findMany.mockResolvedValue([]);

    const ids = await findAuthorizedDepartmentIds(
      db as never,
      'tenant-A',
      'hod-A',
      'verify_grades',
      HOD_ROWS,
    );

    expect(ids).toContain('dept-100');
    expect(db.departments.findMany).toHaveBeenCalledTimes(3);
  });

  it('INV-TRUTH-004: includes a live delegation after 100 rows', async () => {
    const db = prisma();
    const delegations = Array.from({ length: 101 }, (_, index) => ({
      id: `grant-${String(index).padStart(3, '0')}`,
      department_id: `dept-${String(index).padStart(3, '0')}`,
    }));
    db.staff.findFirst.mockResolvedValue(null);
    db.department_delegations.findMany.mockImplementation((args) =>
      Promise.resolve(pageById(delegations, args)),
    );
    db.departments.findMany.mockImplementation(({ where }) =>
      Promise.resolve(
        (where.id?.in ?? []).map((id: string) => ({
          id,
          organization_id: null,
        })),
      ),
    );

    const ids = await findAuthorizedDepartmentIds(
      db as never,
      'tenant-A',
      'teacher-A',
      'verify_grades',
      TEACHER_ROWS,
    );

    expect(ids).toContain('dept-100');
    expect(db.department_delegations.findMany).toHaveBeenCalledTimes(2);
  });

  it('keeps different permissions as distinct active grants', async () => {
    const db = prisma();
    const stored: Array<Record<string, unknown>> = [];
    db.department_delegations.findFirst.mockImplementation(({ where }) =>
      Promise.resolve(
        stored.find((row) => row.permission_key === where.permission_key) ??
          null,
      ),
    );
    db.department_delegations.create.mockImplementation(({ data }) => {
      const row = { id: `grant-${data.permission_key}`, ...data };
      stored.push(row);
      return Promise.resolve(row);
    });
    const base = {
      tenant_id: 'tenant-A',
      department_id: 'dept-MATH',
      delegate_id: 'teacher-A',
      delegator_id: 'hod-A',
      is_active: true,
    };
    const verify = await createDelegationIdempotent(db as never, {
      ...base,
      permission_scope: { permission: 'verify_grades' },
      permission_key: 'verify_grades',
    });
    const reports = await createDelegationIdempotent(db as never, {
      ...base,
      permission_scope: { permission: 'view_reports' },
      permission_key: 'view_reports',
    });
    expect(stored).toHaveLength(2);
    expect(verify.id).toBe('grant-verify_grades');
    expect(reports.id).toBe('grant-view_reports');
    expect(db.department_delegations.findFirst).toHaveBeenNthCalledWith(1, {
      where: expect.objectContaining({ permission_key: 'verify_grades' }),
    });
    expect(db.department_delegations.findFirst).toHaveBeenNthCalledWith(2, {
      where: expect.objectContaining({ permission_key: 'view_reports' }),
    });
  });

  it('returns the database winner when concurrent grant creation loses P2002', async () => {
    const db = prisma();
    const winner = { id: 'grant-CONCURRENT-WINNER' };
    db.department_delegations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    db.department_delegations.create.mockRejectedValue({ code: 'P2002' });
    const result = await createDelegationIdempotent(db as never, {
      tenant_id: 'tenant-A',
      department_id: 'dept-MATH',
      delegate_id: 'teacher-A',
      delegator_id: 'hod-A',
      permission_scope: { permission: 'verify_grades' },
      permission_key: 'verify_grades',
      is_active: true,
    });
    expect(result).toBe(winner);
    expect(db.department_delegations.findFirst).toHaveBeenLastCalledWith({
      where: {
        tenant_id: 'tenant-A',
        department_id: 'dept-MATH',
        delegate_id: 'teacher-A',
        permission_key: 'verify_grades',
        is_active: true,
      },
    });
  });

  it('keeps category independent while persisting a validated department id', async () => {
    const db = prisma();
    db.departments.findFirst.mockResolvedValue({ id: 'dept-MATH' });
    const data = await subjectCreateData(db as never, 'tenant-A', {
      name: 'Tagged Algebra',
      code: 'ALG-TAGGED',
      category: 'core',
      department_id: 'dept-MATH',
    });
    expect(data).toEqual(
      expect.objectContaining({
        name: 'Tagged Algebra',
        category: 'core',
        department_id: 'dept-MATH',
      }),
    );
    expect(db.departments.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'dept-MATH',
        tenant_id: 'tenant-A',
        is_active: true,
      },
      select: { id: true },
    });
  });

  it('puts HOD broadcasts behind the canonical in-app governance guard', () => {
    const handler = HodAnnouncementsController.prototype.create;
    const guards = Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
    expect(guards).toContain(CommSendPermissionGuard);
    expect(Reflect.getMetadata(COMM_SEND_PERMISSION_KEY, handler)).toEqual({
      kind: 'broadcast',
      channel: 'in_app',
    });
    expect(
      evaluateCommSendPermission(
        [
          {
            role: 'hod',
            can_send: true,
            can_broadcast: false,
          },
        ],
        ['hod'],
        'broadcast',
      ).allowed,
    ).toBe(false);
    expect(
      evaluateCommSendPermission(
        [
          {
            role: 'hod',
            can_send: true,
            can_broadcast: true,
            requires_approval: true,
          },
        ],
        ['hod'],
        'broadcast',
      ).requiresApproval,
    ).toBe(true);
    expect(
      evaluateCommSendPermission(
        [
          {
            role: 'hod',
            can_send: true,
            can_broadcast: true,
            requires_approval: false,
            daily_limit: null,
          },
        ],
        ['hod'],
        'broadcast',
      ),
    ).toEqual({ allowed: true, requiresApproval: false, dailyLimit: null });
  });

  it('materializes a non-empty department audience and never writes a foreign recipient [PENDING MIGRATION — NOT DEPLOYED: announcement_department_recipients]', async () => {
    const db = prisma();
    db.staff.findFirst.mockResolvedValue({ id: 'staff-HOD' });
    db.departments.findFirst
      .mockResolvedValueOnce({ head_of_department_id: 'staff-HOD' })
      .mockResolvedValueOnce({
        id: 'dept-MATH',
        name: 'Mathematics',
        organization_id: 'school-MATH',
      });
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { user_id: 'user-MATH-1' },
          { user_id: 'user-MATH-2' },
        ]),
      announcements: {
        create: jest.fn().mockResolvedValue({ id: 'announcement-MATH' }),
      },
      announcement_department_recipients: {
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    };
    db.$transaction.mockImplementation((work) => work(tx));

    await createDepartmentAnnouncement(
      db as never,
      {
        tenantId: 'tenant-A',
        departmentId: 'dept-MATH',
        authorId: 'hod-A',
        title: 'Tagged Math Notice',
        content: 'Only Mathematics',
        targetAudience: 'all',
      },
      { userId: 'hod-A', roles: ['hod'], roleRows: HOD_ROWS },
    );

    expect(tx.announcements.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        department_id: 'dept-MATH',
        organization_id: 'school-MATH',
        title: 'Tagged Math Notice',
      }),
    });
    const rows =
      tx.announcement_department_recipients.createMany.mock.calls[0][0].data;
    expect(rows).toHaveLength(2);
    expect(rows.map((row: { user_id: string }) => row.user_id)).toEqual([
      'user-MATH-1',
      'user-MATH-2',
    ]);
    expect(rows).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ user_id: 'user-SCIENCE-FOREIGN' }),
      ]),
    );
  });

  it('refuses to create a department announcement with no school owner', async () => {
    const db = prisma();
    db.staff.findFirst.mockResolvedValue({ id: 'staff-HOD' });
    db.departments.findFirst
      .mockResolvedValueOnce({ head_of_department_id: 'staff-HOD' })
      .mockResolvedValueOnce({
        id: 'dept-MATH',
        name: 'Mathematics',
        organization_id: null,
      });

    await expect(
      createDepartmentAnnouncement(
        db as never,
        {
          tenantId: 'tenant-A',
          departmentId: 'dept-MATH',
          authorId: 'hod-A',
          title: 'Unowned',
          content: 'Must not publish',
          targetAudience: 'all',
        },
        { userId: 'hod-A', roles: ['hod'], roleRows: HOD_ROWS },
      ),
    ).rejects.toThrow('organization ownership cannot be established');
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('scopes HOD history by department and ordinary readers by materialized recipient [PENDING MIGRATION — NOT DEPLOYED: announcement_department_recipients]', async () => {
    const db = prisma();
    db.announcements.findMany.mockResolvedValue([
      { id: 'announcement-MATH', department_id: 'dept-MATH' },
    ]);
    db.departments.findFirst.mockResolvedValue({
      id: 'dept-MATH',
      name: 'Mathematics',
      organization_id: null,
      head_of_department_id: null,
    });
    const rows = await listDepartmentAnnouncements(
      db as never,
      'dept-MATH',
      'hod-A',
      'tenant-A',
      { userId: 'admin-A', roles: ['admin'], roleRows: ADMIN_ROWS },
    );
    expect(rows).toHaveLength(1);
    expect(db.announcements.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-A',
          department_id: 'dept-MATH',
          author_id: 'hod-A',
        },
      }),
    );

    db.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
    await expect(
      announcementDepartmentScope(db as never, 'tenant-A', 'student-A'),
    ).resolves.toEqual({
      OR: [
        { department_id: null },
        {
          announcement_department_recipients: {
            some: { tenant_id: 'tenant-A', user_id: 'student-A' },
          },
        },
      ],
    });
  });

  it('preserves school-wide reads for an authorized principal', async () => {
    const db = prisma();
    db.user_roles.findMany.mockResolvedValue([{ role: 'principal' }]);
    await expect(
      announcementDepartmentScope(db as never, 'tenant-A', 'principal-A'),
    ).resolves.toEqual({});
  });

  it('resolves only permission-matching department ids', async () => {
    const db = prisma();
    db.staff.findFirst.mockResolvedValue(null);
    db.department_delegations.findMany.mockImplementation(({ where }) =>
      Promise.resolve(
        where.permission_key === 'verify_grades'
          ? [{ department_id: 'dept-VERIFY' }]
          : [],
      ),
    );
    db.departments.findMany.mockResolvedValue([
      { id: 'dept-VERIFY', organization_id: null },
    ]);
    const ids = await findAuthorizedDepartmentIds(
      db as never,
      'tenant-A',
      'teacher-A',
      'verify_grades',
      TEACHER_ROWS,
    );
    expect(ids).toEqual(['dept-VERIFY']);
  });
});
