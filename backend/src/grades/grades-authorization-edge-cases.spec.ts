import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { TranscriptActivationEvidenceController } from './transcript-activation-evidence.controller';
import { TranscriptActivationEvidenceService } from './transcript-activation-evidence.service';
import {
  assertTranscriptActivationEvidenced,
  TRANSCRIPT_ACTIVATION_NOT_EVIDENCED,
} from './transcript-activation-gate.helper';
import { gradePct, round2 } from './grades-academic.helper';
import {
  assertStudentGradeAccess,
  gradeCallerCoversOrganization,
  gradeReadScopeWhere,
} from './grades-read-authorization.helper';
import {
  resolveCurrentStudentId,
  resolveProfileTenantId,
} from './grades-current-student.helper';
import { listStudentGradesPage } from './grades-student-pagination.helper';
import {
  gradeRolesEffectiveAtTarget,
  loadGradeSectionOrganization,
  loadGradeWriteTarget,
} from './grades-write-organization.guard';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';

function gradeReadPrisma() {
  return staffedAt(
    {
      students: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      user_roles: { findMany: jest.fn() },
      guardians: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      student_guardians: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findFirst: jest.fn() },
      student_enrollments: { findFirst: jest.fn() },
      class_subjects: { findMany: jest.fn() },
      class_sections: { findMany: jest.fn() },
      timetable_entries: { findMany: jest.fn() },
    },
    SCHOOL,
    'school-a',
    'school-b',
  );
}

describe('grade read edge contracts', () => {
  it('fails before a database read when immutable authority is incomplete', async () => {
    const prisma = gradeReadPrisma();
    await expect(
      assertStudentGradeAccess(
        prisma as unknown as PrismaService,
        '',
        'student-1',
        { userId: 'user-1', roles: ['admin'] },
      ),
    ).rejects.toThrow('Missing grade-read authority');
    await expect(
      gradeReadScopeWhere(prisma as unknown as PrismaService, TENANT, {
        userId: 'user-1',
        roles: [],
      }),
    ).rejects.toThrow('Missing grade-read authority');
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('distinguishes a missing learner from an unauthorized learner', async () => {
    const prisma = gradeReadPrisma();
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(
      assertStudentGradeAccess(
        prisma as unknown as PrismaService,
        TENANT,
        'student-1',
        { userId: 'admin-1', roles: ['admin'] },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('lets the student read their own row without a guardian lookup', async () => {
    const prisma = gradeReadPrisma();
    prisma.students.findFirst.mockResolvedValue({
      id: 'student-1',
      profile_id: 'student-user',
      organization_id: SCHOOL,
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'student', organization_id: SCHOOL },
    ]);

    await expect(
      assertStudentGradeAccess(
        prisma as unknown as PrismaService,
        TENANT,
        'student-1',
        { userId: 'student-user', roles: ['student'] },
      ),
    ).resolves.toBeUndefined();
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('returns the compact tenant predicate for tenant-wide leadership', async () => {
    const prisma = gradeReadPrisma();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);

    await expect(
      gradeReadScopeWhere(prisma as unknown as PrismaService, TENANT, {
        userId: 'admin-1',
        roles: ['ADMIN'],
      }),
    ).resolves.toEqual({ tenant_id: TENANT });
    expect(prisma.class_subjects.findMany).not.toHaveBeenCalled();
  });

  it('unions subject, timetable, and homeroom teaching relationships', async () => {
    const prisma = gradeReadPrisma();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: SCHOOL },
    ]);
    prisma.class_subjects.findMany.mockResolvedValue([
      { class_section_id: 'section-subject', subject_id: 'subject-1' },
    ]);
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    prisma.class_sections.findMany.mockResolvedValue([
      { id: 'section-homeroom' },
    ]);
    prisma.timetable_entries.findMany.mockResolvedValue([
      { class_section_id: 'section-timetable', subject_id: 'subject-2' },
    ]);

    await expect(
      gradeReadScopeWhere(prisma as unknown as PrismaService, TENANT, {
        userId: 'teacher-user',
        roles: ['teacher'],
      }),
    ).resolves.toEqual({
      tenant_id: TENANT,
      OR: [
        { class_section_id: 'section-subject', subject_id: 'subject-1' },
        { class_section_id: 'section-timetable', subject_id: 'subject-2' },
        { class_section_id: 'section-homeroom' },
      ],
    });
  });

  it('requires a controller-bound student for learner list routes', async () => {
    const prisma = gradeReadPrisma();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'parent', organization_id: SCHOOL },
    ]);
    await expect(
      gradeReadScopeWhere(prisma as unknown as PrismaService, TENANT, {
        userId: 'parent-user',
        roles: ['parent'],
      }),
    ).resolves.toEqual({
      tenant_id: TENANT,
      OR: [{ student_id: { in: [] } }],
    });

    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'student', organization_id: SCHOOL },
    ]);
    await expect(
      gradeReadScopeWhere(prisma as unknown as PrismaService, TENANT, {
        userId: 'student-user',
        roles: ['teacher'],
      }),
    ).resolves.toEqual({
      tenant_id: TENANT,
      OR: [{ id: { in: [] } }],
    });
  });

  it('answers organization coverage from the same authorizing role rows', async () => {
    const prisma = gradeReadPrisma();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: SCHOOL },
      { role: 'teacher', organization_id: 'school-b' },
    ]);
    await expect(
      gradeCallerCoversOrganization(
        prisma as unknown as PrismaService,
        TENANT,
        SCHOOL,
        { userId: 'mixed-user', roles: ['admin'] },
      ),
    ).resolves.toBe(true);
    await expect(
      gradeCallerCoversOrganization(
        prisma as unknown as PrismaService,
        TENANT,
        'school-b',
        { userId: 'mixed-user', roles: ['admin'] },
      ),
    ).resolves.toBe(false);
  });
});

describe('grade write organization contracts', () => {
  it('loads the class or program organization and rejects a cross-tenant section', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({
        classes: { organization_id: SCHOOL },
        programs: { organization_id: 'program-school' },
      })
      .mockResolvedValueOnce({
        classes: null,
        programs: { organization_id: 'program-school' },
      })
      .mockResolvedValueOnce(null);
    const prisma = {
      class_sections: { findFirst },
    } as unknown as PrismaService;
    staffedAt(prisma, SCHOOL, 'school-b', 'program-school');

    await expect(
      loadGradeSectionOrganization(prisma, 'section-1', TENANT),
    ).resolves.toBe(SCHOOL);
    await expect(
      loadGradeSectionOrganization(prisma, 'section-2', TENANT),
    ).resolves.toBe('program-school');
    await expect(
      loadGradeSectionOrganization(prisma, 'section-3', TENANT),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('maps a persisted grade into the canonical write target', async () => {
    const prisma = {
      grades: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({
            entered_by: 'teacher-1',
            subject_id: 'subject-1',
            class_sections: {
              classes: null,
              programs: { organization_id: SCHOOL },
            },
          })
          .mockResolvedValueOnce(null),
      },
    } as unknown as PrismaService;
    staffedAt(prisma, SCHOOL, 'school-b', 'program-school');
    await expect(
      loadGradeWriteTarget(prisma, 'grade-1', TENANT),
    ).resolves.toEqual({
      enteredBy: 'teacher-1',
      subjectId: 'subject-1',
      organizationId: SCHOOL,
    });
    await expect(
      loadGradeWriteTarget(prisma, 'missing', TENANT),
    ).resolves.toBeNull();
  });

  it('intersects requested capabilities with roles effective at the target school', async () => {
    const prisma = {
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          { role: 'admin', organization_id: SCHOOL },
          { role: 'teacher', organization_id: 'school-b' },
          { role: 'not-a-role', organization_id: SCHOOL },
        ]),
      },
    } as unknown as PrismaService;
    staffedAt(prisma, SCHOOL, 'school-b', 'program-school');

    await expect(
      gradeRolesEffectiveAtTarget(
        prisma,
        TENANT,
        'mixed-user',
        ['admin', 'teacher', 'not-a-role'],
        SCHOOL,
      ),
    ).resolves.toEqual(['admin']);
    await expect(
      gradeRolesEffectiveAtTarget(
        prisma,
        TENANT,
        'mixed-user',
        ['teacher'],
        SCHOOL,
      ),
    ).rejects.toThrow('No role row authorizes this grade in its school');
  });
});

describe('grade paging and current-student contracts', () => {
  it('distinguishes absent and ambiguous current-student profiles', async () => {
    const profiles = { findUnique: jest.fn() };
    const students = { findMany: jest.fn() };
    const prisma = { profiles, students } as unknown as PrismaService;
    staffedAt(prisma, SCHOOL, 'school-b', 'program-school');

    profiles.findUnique.mockResolvedValue(null);
    await expect(resolveProfileTenantId(prisma, 'user-1')).resolves.toBeNull();
    await expect(
      resolveCurrentStudentId(prisma, 'user-1'),
    ).rejects.toBeInstanceOf(NotFoundException);

    profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    students.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'student-1' }, { id: 'student-2' }]);
    await expect(
      resolveCurrentStudentId(prisma, 'user-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      resolveCurrentStudentId(prisma, 'user-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns one current learner and pins the lookup to tenant plus live profile', async () => {
    const students = {
      findMany: jest.fn().mockResolvedValue([{ id: 'student-1' }]),
    };
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      students,
    } as unknown as PrismaService;
    staffedAt(prisma, SCHOOL, 'school-b', 'program-school');
    await expect(resolveCurrentStudentId(prisma, 'user-1')).resolves.toBe(
      'student-1',
    );
    expect(students.findMany).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, profile_id: 'user-1', deleted_at: null },
      select: { id: true },
      take: 2,
    });
  });

  it('supports bounded numbered pages and reports whether another page exists', async () => {
    const grades = {
      findMany: jest.fn().mockResolvedValue([{ id: 'grade-1' }]),
      count: jest.fn().mockResolvedValue(5),
    };
    const prisma = { grades } as unknown as PrismaService;
    staffedAt(prisma, SCHOOL, 'school-b', 'program-school');
    await expect(
      listStudentGradesPage(
        prisma,
        { tenant_id: TENANT },
        { page: 2, limit: 2 },
      ),
    ).resolves.toEqual({
      data: [{ id: 'grade-1' }],
      meta: { total: 5, page: 2, limit: 2, hasMore: true },
    });
    expect(grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 2, take: 2 }),
    );
  });

  it('keeps percentage precedence and decimal half-up rounding exact', () => {
    expect(
      gradePct({ percentage: '72.50', marks_obtained: '1', max_marks: 2 }),
    ).toBe(72.5);
    expect(round2(1.005)).toBe(1.01);
  });
});

describe('grades authorization edge cases', () => {
  it('BP-BLUEPRINT-0594-AC-001 passes boundary signing snapshot and appeal recovery cases independently before activation', async () => {
    // The evidence report is a staff-only read; guardians and students are not admitted.
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      TranscriptActivationEvidenceController.prototype.report,
    ) as string[];
    expect(roles).toEqual(
      expect.arrayContaining([UserRole.REGISTRAR, UserRole.PRINCIPAL]),
    );
    expect(roles).not.toContain(UserRole.STUDENT);
    expect(roles).not.toContain(UserRole.PARENT);

    const controller = new TranscriptActivationEvidenceController(
      new TranscriptActivationEvidenceService(),
    );
    const report = await controller.report();
    const inProcess = report.cases.filter((c) => c.status !== 'not_evidenced');
    expect(inProcess.length).toBeGreaterThan(0);
    expect(inProcess.every((c) => c.status === 'passed')).toBe(true);
    expect(report.status).toBe('blocked');
    expect(report.issuance_enabled).toBe(false);

    // Activation authority is never granted by a role: the gate still refuses.
    const refused = await assertTranscriptActivationEvidenced().catch(
      (e: unknown) => e,
    );
    expect(refused).toBeInstanceOf(ConflictException);
    expect(
      ((refused as ConflictException).getResponse() as { code: string }).code,
    ).toBe(TRANSCRIPT_ACTIVATION_NOT_EVIDENCED);
  });
});
