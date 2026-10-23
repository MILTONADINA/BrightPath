import { Test, TestingModule } from '@nestjs/testing';
import { asPrisma } from '../common/testing/in-memory-where';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { StudentsProfileService } from './students-profile.service';
import { PrismaService } from '../prisma/prisma.service';
import { matches, type Row } from '../common/testing/in-memory-where';

describe('StudentsProfileService — parent-child access (audit #19)', () => {
  let service: StudentsProfileService;
  let prisma: {
    students: { findFirst: jest.Mock };
    guardians: { findFirst: jest.Mock };
  };

  const tenant = 'tenant-1';
  const parentCaller = { userId: 'parent-1', roles: ['parent'] };
  const adminCaller = {
    userId: 'admin-1',
    roles: ['admin'],
    authorizedRoleRows: [{ role: 'admin', organization_id: null }],
  };

  /**
   * The service's own lookup queries `where.profile_id` (no `id`), while the
   * self-access check inside validateParentChildAccess queries
   * `where: { id, profile_id: userId }`. This helper returns the resolved
   * student only for the service lookup and null for the self-check, modelling
   * a non-self (parent) caller — so the existing parent-link behaviour holds.
   */
  const resolveStudentForServiceOnly = (student: { id: string } | null) =>
    jest
      .fn()
      .mockImplementation(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve('id' in where ? null : student),
      );

  beforeEach(async () => {
    prisma = {
      students: { findFirst: jest.fn() },
      guardians: { findFirst: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentsProfileService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(StudentsProfileService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getByProfile', () => {
    it('blocks a PARENT not linked to the resolved student', async () => {
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'student-9',
      });
      prisma.guardians.findFirst.mockResolvedValue(null); // not linked
      await expect(
        service.getByProfile('profile-9', tenant, parentCaller),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows a PARENT linked to the resolved student', async () => {
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'student-1',
      });
      prisma.guardians.findFirst.mockResolvedValue({ id: 'g1' }); // linked
      const result = await service.getByProfile(
        'profile-1',
        tenant,
        parentCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
      expect(prisma.guardians.findFirst).toHaveBeenCalled();
    });

    it('allows a STUDENT reading their OWN record without a guardian link', async () => {
      // Both the service lookup and the self-check resolve the same student row
      // owned by this auth user (profile_id == userId) -> self access allowed.
      prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
      const studentCaller = { userId: 'student-auth-1', roles: ['student'] };
      const result = await service.getByProfile(
        'student-auth-1',
        tenant,
        studentCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
      // Self-ownership short-circuits before any guardian-link lookup.
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });

    it('blocks a STUDENT reading a DIFFERENT student record', async () => {
      // Service resolves another student (profile lookup), but the self-check
      // (where.id present) finds no row owned by this user, and the student is
      // not a guardian -> denied.
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'other-student',
      });
      prisma.guardians.findFirst.mockResolvedValue(null);
      const studentCaller = { userId: 'student-auth-1', roles: ['student'] };
      await expect(
        service.getByProfile('other-profile', tenant, studentCaller),
      ).rejects.toThrow(ForbiddenException);
    });

    it('does not check linkage for staff callers (admin)', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
      const result = await service.getByProfile(
        'profile-1',
        tenant,
        adminCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });

    it('skips linkage check when no student is found (returns null)', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      const result = await service.getByProfile(
        'missing',
        tenant,
        parentCaller,
      );
      expect(result).toBeNull();
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });

    it('skips linkage check when no caller context is supplied', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
      const result = await service.getByProfile('profile-1', tenant);
      expect(result).toEqual({ id: 'student-1' });
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('getByProfileWithEnrollments', () => {
    it('blocks a PARENT not linked to the resolved student', async () => {
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'student-9',
      });
      prisma.guardians.findFirst.mockResolvedValue(null);
      await expect(
        service.getByProfileWithEnrollments('profile-9', tenant, parentCaller),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows a linked PARENT', async () => {
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'student-1',
      });
      prisma.guardians.findFirst.mockResolvedValue({ id: 'g1' });
      const result = await service.getByProfileWithEnrollments(
        'profile-1',
        tenant,
        parentCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
      expect(prisma.guardians.findFirst).toHaveBeenCalled();
    });

    it('allows a STUDENT reading their OWN record (self) without a guardian link', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
      const studentCaller = { userId: 'student-auth-1', roles: ['student'] };
      const result = await service.getByProfileWithEnrollments(
        'student-auth-1',
        tenant,
        studentCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });

    it('returns null without a linkage check when no student found', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      const result = await service.getByProfileWithEnrollments(
        'missing',
        tenant,
        parentCaller,
      );
      expect(result).toBeNull();
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('getStudentIdByProfile', () => {
    it('blocks a PARENT not linked to the resolved student', async () => {
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'student-9',
      });
      prisma.guardians.findFirst.mockResolvedValue(null);
      await expect(
        service.getStudentIdByProfile('profile-9', tenant, parentCaller),
      ).rejects.toThrow(ForbiddenException);
    });

    it('returns { id } for a linked PARENT', async () => {
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'student-1',
      });
      prisma.guardians.findFirst.mockResolvedValue({ id: 'g1' });
      const result = await service.getStudentIdByProfile(
        'profile-1',
        tenant,
        parentCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
      expect(prisma.guardians.findFirst).toHaveBeenCalled();
    });

    it('returns null without a linkage check when no student found', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      const result = await service.getStudentIdByProfile(
        'missing',
        tenant,
        parentCaller,
      );
      expect(result).toBeNull();
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });
  });
});

const WIDE = { tenantWide: true, organizationIds: [] as string[] };

describe('StudentsProfileService — createCounselingSession FK-on-write (R37-01)', () => {
  let service: StudentsProfileService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    students: { findFirst: jest.Mock };
    staff: { findFirst: jest.Mock };
    counseling_sessions: { create: jest.Mock };
  };

  const baseDto = {
    student_id: 'student-1',
    counselor_id: 'staff-1',
    reason: 'Academic stress',
    session_date: '2026-04-27',
    notes: 'follow up',
  };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      students: { findFirst: jest.fn() },
      staff: { findFirst: jest.fn() },
      counseling_sessions: {
        create: jest.fn().mockResolvedValue({ id: 'cs-1' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentsProfileService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(StudentsProfileService);
  });

  afterEach(() => jest.clearAllMocks());

  it('writes only allowlisted columns with the caller-resolved tenant', async () => {
    prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    const result = await service.createCounselingSession(
      baseDto as never,
      'user-1',
      WIDE,
    );
    expect(result).toEqual({ id: 'cs-1' });
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: 'student-1', tenant_id: 'tenant-1', deleted_at: null },
      select: { id: true },
    });
    expect(prisma.staff.findFirst).toHaveBeenCalledWith({
      where: { id: 'staff-1', tenant_id: 'tenant-1', deleted_at: null },
      select: { id: true },
    });
    expect(prisma.counseling_sessions.create).toHaveBeenCalledWith({
      data: {
        tenant_id: 'tenant-1',
        student_id: 'student-1',
        counselor_id: 'staff-1',
        session_type: null,
        // @db.Date column: helper converts the date-only string to a UTC-midnight Date.
        session_date: new Date('2026-04-27T00:00:00Z'),
        session_time: null,
        reason: 'Academic stress',
        notes: 'follow up',
      },
    });
  });

  it('rejects a foreign-tenant student_id with 404 and never writes', async () => {
    prisma.students.findFirst.mockResolvedValue(null); // not in tenant-1
    await expect(
      service.createCounselingSession(baseDto as never, 'user-1', WIDE),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.counseling_sessions.create).not.toHaveBeenCalled();
  });

  it('rejects a foreign-tenant counselor_id with 404 and never writes', async () => {
    prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
    prisma.staff.findFirst.mockResolvedValue(null); // not in tenant-1
    await expect(
      service.createCounselingSession(baseDto as never, 'user-1', WIDE),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.counseling_sessions.create).not.toHaveBeenCalled();
  });

  it('skips the staff guard when no counselor_id is supplied', async () => {
    prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
    const { counselor_id, ...noCounselor } = baseDto;
    void counselor_id;
    await service.createCounselingSession(noCounselor as never, 'user-1', WIDE);
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    expect(prisma.counseling_sessions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ counselor_id: null }),
    });
  });

  it('throws TENANT_NOT_FOUND when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(
      service.createCounselingSession(baseDto as never, 'orphan', WIDE),
    ).rejects.toThrow('User tenant not found');
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
    expect(prisma.counseling_sessions.create).not.toHaveBeenCalled();
  });

  // INV-TENANCY-013: the body's student_id is not covered by any guard.
  it('scopes the body student_id to the caller school in the query', async () => {
    prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    await service.createCounselingSession(baseDto as never, 'user-1', {
      tenantWide: false,
      organizationIds: ['school-1'],
    });
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'student-1',
        tenant_id: 'tenant-1',
        deleted_at: null,
        organization_id: { in: ['school-1'] },
      },
      select: { id: true },
    });
  });

  it('404s a same-tenant student of a sibling school and never writes', async () => {
    const rows = [
      {
        id: 'student-1',
        tenant_id: 'tenant-1',
        organization_id: 'school-2',
        deleted_at: null,
      },
    ];
    prisma.students.findFirst.mockImplementation(
      async ({ where }: { where: Row }) =>
        rows.find((row) => matches(row, where)) ?? null,
    );
    await expect(
      service.createCounselingSession(baseDto as never, 'user-1', {
        tenantWide: false,
        organizationIds: ['school-1'],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    expect(prisma.counseling_sessions.create).not.toHaveBeenCalled();
  });

  it('fails closed when the request carries no school scope', async () => {
    const rows = [
      {
        id: 'student-1',
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        deleted_at: null,
      },
    ];
    prisma.students.findFirst.mockImplementation(
      async ({ where }: { where: Row }) =>
        rows.find((row) => matches(row, where)) ?? null,
    );
    await expect(
      service.createCounselingSession(baseDto as never, 'user-1', {
        tenantWide: false,
        organizationIds: [],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.counseling_sessions.create).not.toHaveBeenCalled();
  });
});

// INV-TENANCY-013: by-profile lookups carry the caller's school predicate in
// the student query itself.
describe('StudentsProfileService — school scope on by-profile reads', () => {
  const tenant = 'tenant-1';
  const rows = [
    {
      id: 'stu-1',
      profile_id: 'p-1',
      tenant_id: tenant,
      organization_id: 's1',
    },
    {
      id: 'stu-2',
      profile_id: 'p-2',
      tenant_id: tenant,
      organization_id: 's2',
    },
  ];
  const school1Teacher = {
    userId: 't-1',
    roles: ['teacher'],
    organizationScope: { tenantWide: false, organizationIds: ['s1'] },
    authorizedRoleRows: [{ role: 'teacher', organization_id: 's1' }],
  };
  let service: StudentsProfileService;
  let findFirst: jest.Mock;

  beforeEach(() => {
    findFirst = jest.fn(
      async ({ where }: { where: Record<string, any> }) =>
        rows.find(
          (r) =>
            r.profile_id === where.profile_id &&
            r.tenant_id === where.tenant_id &&
            (!where.organization_id ||
              where.organization_id.in.includes(r.organization_id)),
        ) ?? null,
    );
    service = new StudentsProfileService(
      asPrisma({
        students: { findFirst },
        guardians: { findFirst: jest.fn() },
        // The teacher is the class teacher of the student's section.
        staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
        student_enrollments: {
          findMany: jest.fn().mockResolvedValue([
            {
              class_section_id: 'cs-1',
              class_sections: { class_teacher_id: 'staff-1' },
            },
          ]),
        },
      }),
    );
  });

  it.each([
    ['getByProfile'],
    ['getByProfileWithEnrollments'],
    ['getStudentIdByProfile'],
  ] as const)('%s: school-1 staff reads school 1, not school 2', async (m) => {
    await expect(
      service[m]('p-1', tenant, school1Teacher),
    ).resolves.toMatchObject({ id: 'stu-1' });
    await expect(service[m]('p-2', tenant, school1Teacher)).resolves.toBeNull();
  });

  it.each([
    ['getByProfile'],
    ['getByProfileWithEnrollments'],
    ['getStudentIdByProfile'],
  ] as const)(
    '%s: a school-1 teacher who does not teach the student gets the same null as a missing student',
    async (m) => {
      const module = await Test.createTestingModule({
        providers: [
          StudentsProfileService,
          {
            provide: PrismaService,
            useValue: {
              students: { findFirst },
              guardians: { findFirst: jest.fn() },
              staff: {
                findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
              },
              student_enrollments: {
                findMany: jest.fn().mockResolvedValue([
                  {
                    class_section_id: 'cs-1',
                    class_sections: { class_teacher_id: 'someone-else' },
                  },
                ]),
              },
              timetable_entries: {
                findFirst: jest.fn().mockResolvedValue(null),
              },
            },
          },
        ],
      }).compile();
      const untaught = module.get(StudentsProfileService);
      await expect(
        untaught[m]('p-1', tenant, school1Teacher),
      ).resolves.toBeNull();
    },
  );

  it('a tenant-wide admin reads either school of its tenant', async () => {
    const admin = {
      userId: 'a-1',
      roles: ['admin'],
      organizationScope: { tenantWide: true, organizationIds: [] },
      authorizedRoleRows: [{ role: 'admin', organization_id: null }],
    };
    await expect(
      service.getByProfile('p-2', tenant, admin),
    ).resolves.toMatchObject({ id: 'stu-2' });
    await expect(
      service.getByProfile('p-2', 'tenant-other', admin),
    ).resolves.toBeNull();
  });
});
