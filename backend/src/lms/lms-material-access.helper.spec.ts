import { APP_ROLES, type AppRole } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  hasTenantMaterialAccess,
  materialAudienceWhere,
  resolveMaterialAudienceForCaller,
  resolveMaterialClassIdsForCaller,
  PUBLISHED_MATERIAL_WHERE,
  studentAccessibleMaterialWhere,
} from './lms-material-access.helper';

/**
 * These helpers are the ONLY thing standing between a learner and every course
 * material in the tenant: Prisma runs as service_role and bypasses RLS, so the
 * explicit `tenant_id` in each where clause below is the whole isolation story.
 * The assertions therefore lock three separate things — the tenant scoping, the
 * fail-closed empty audience (a caller with no enrolment must resolve to an
 * allowlist that matches NOTHING, never to "unrestricted"), and the publication-state
 * filter that keeps staff-only drafts out of a learner's list.
 */
describe('lms-material-access.helper', () => {
  const TENANT = 'tenant-1';
  let prisma: any;

  beforeEach(() => {
    prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(null) },
      student_guardians: { findMany: jest.fn().mockResolvedValue([]) },
      student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
      student_course_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
    };
  });

  const p = () => prisma as PrismaService;

  describe('hasTenantMaterialAccess', () => {
    it.each([
      APP_ROLES.ADMIN,
      APP_ROLES.SCHOOL_ADMIN,
      APP_ROLES.PRINCIPAL,
      APP_ROLES.HOD,
      APP_ROLES.TEACHER,
    ])('grants tenant-wide material access to %s', (role) => {
      expect(hasTenantMaterialAccess([role])).toBe(true);
    });

    it.each([
      [APP_ROLES.STUDENT],
      [APP_ROLES.PARENT],
      [APP_ROLES.LIBRARIAN],
      [APP_ROLES.NURSE],
    ])('refuses tenant-wide material access to %s', (role) => {
      expect(hasTenantMaterialAccess([role])).toBe(false);
    });

    it('refuses an empty role list', () => {
      expect(hasTenantMaterialAccess([])).toBe(false);
    });

    it('grants access to a student who is also a teacher', () => {
      expect(
        hasTenantMaterialAccess([APP_ROLES.STUDENT, APP_ROLES.TEACHER]),
      ).toBe(true);
    });
  });

  describe('resolveMaterialClassIdsForCaller', () => {
    it('returns null (tenant-wide) for staff without touching the database', async () => {
      await expect(
        resolveMaterialClassIdsForCaller(p(), 'u1', TENANT, [
          APP_ROLES.TEACHER,
        ]),
      ).resolves.toBeNull();
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
      expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    });

    // An absent caller identity must resolve to the empty allowlist, NOT to the
    // null that means "tenant-wide staff access".
    it('returns an empty allowlist (not null) when there is no userId', async () => {
      await expect(
        resolveMaterialClassIdsForCaller(p(), undefined, TENANT, [
          APP_ROLES.STUDENT,
        ]),
      ).resolves.toEqual([]);
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('resolves and de-duplicates the enrolled class ids for a student', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'stud-1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'cls-a' } },
        { class_sections: { class_id: 'cls-a' } },
        { class_sections: { class_id: 'cls-b' } },
      ]);
      await expect(
        resolveMaterialClassIdsForCaller(p(), 'u1', TENANT, [
          APP_ROLES.STUDENT,
        ]),
      ).resolves.toEqual(['cls-a', 'cls-b']);
    });

    it('scopes the student lookup by tenant and excludes soft-deleted students', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'stud-1' });
      await resolveMaterialClassIdsForCaller(p(), 'u1', TENANT, [
        APP_ROLES.STUDENT,
      ]);
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: { profile_id: 'u1', tenant_id: TENANT, deleted_at: null },
        select: { id: true },
      });
    });

    it('scopes the enrolment lookup by tenant and to currently-enrolled rows', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'stud-1' });
      await resolveMaterialClassIdsForCaller(p(), 'u1', TENANT, [
        APP_ROLES.STUDENT,
      ]);
      expect(prisma.student_enrollments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: TENANT,
            student_id: { in: ['stud-1'] },
            status: { in: ENROLLED_STATUSES },
            deleted_at: null,
          },
        }),
      );
    });

    // A `student` JWT whose profile has no students row in THIS tenant must read
    // nothing — and must not issue an unscoped enrolment query either.
    it('returns an empty allowlist when the student row is absent in this tenant', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      await expect(
        resolveMaterialClassIdsForCaller(p(), 'u1', TENANT, [
          APP_ROLES.STUDENT,
        ]),
      ).resolves.toEqual([]);
      expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    });

    it('drops enrolment rows whose class_sections relation is missing', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'stud-1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: null },
        { class_sections: { class_id: null } },
        { class_sections: { class_id: 'cls-real' } },
      ]);
      await expect(
        resolveMaterialClassIdsForCaller(p(), 'u1', TENANT, [
          APP_ROLES.STUDENT,
        ]),
      ).resolves.toEqual(['cls-real']);
    });

    it('FR-003: a parent is never resolved to a learner audience through guardian links', async () => {
      prisma.student_guardians.findMany.mockResolvedValue([
        { student_id: 'stud-1' },
      ]);
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'cls-a' } },
      ]);
      await expect(
        resolveMaterialClassIdsForCaller(p(), 'guardian-user', TENANT, [
          APP_ROLES.PARENT,
        ]),
      ).resolves.toEqual([]);
      // Guardian access is the separate grant path; no link or enrolment is read here.
      expect(prisma.student_guardians.findMany).not.toHaveBeenCalled();
      expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('returns an empty allowlist for a parent with no linked children', async () => {
      prisma.student_guardians.findMany.mockResolvedValue([]);
      await expect(
        resolveMaterialClassIdsForCaller(p(), 'guardian-user', TENANT, [
          APP_ROLES.PARENT,
        ]),
      ).resolves.toEqual([]);
      expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    });

    // Neither staff nor learner: e.g. a librarian. Fails closed to the empty
    // allowlist without any identity lookup.
    it('returns an empty allowlist for a non-staff, non-learner role', async () => {
      await expect(
        resolveMaterialClassIdsForCaller(p(), 'u1', TENANT, [
          APP_ROLES.LIBRARIAN,
        ]),
      ).resolves.toEqual([]);
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
      expect(prisma.student_guardians.findMany).not.toHaveBeenCalled();
    });
  });

  describe('resolveMaterialAudienceForCaller', () => {
    it('returns null (tenant-wide) for staff without touching the database', async () => {
      await expect(
        resolveMaterialAudienceForCaller(p(), 'u1', TENANT, [APP_ROLES.HOD]),
      ).resolves.toBeNull();
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('returns an empty audience (not null) when there is no userId', async () => {
      await expect(
        resolveMaterialAudienceForCaller(p(), undefined, TENANT, [
          APP_ROLES.STUDENT,
        ]),
      ).resolves.toEqual({ classIds: [], courseIds: [] });
      expect(prisma.student_course_enrollments.findMany).not.toHaveBeenCalled();
    });

    it('resolves both the class and course audience for a student', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'stud-1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'cls-a' } },
      ]);
      prisma.student_course_enrollments.findMany.mockResolvedValue([
        { course_id: 'crs-1' },
        { course_id: 'crs-1' },
        { course_id: 'crs-2' },
      ]);
      await expect(
        resolveMaterialAudienceForCaller(p(), 'u1', TENANT, [
          APP_ROLES.STUDENT,
        ]),
      ).resolves.toEqual({
        classIds: ['cls-a'],
        courseIds: ['crs-1', 'crs-2'],
      });
    });

    it('scopes the course-enrolment lookup by tenant and enrolled status', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'stud-1' });
      await resolveMaterialAudienceForCaller(p(), 'u1', TENANT, [
        APP_ROLES.STUDENT,
      ]);
      expect(prisma.student_course_enrollments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: TENANT,
            student_id: { in: ['stud-1'] },
            status: { in: ENROLLED_STATUSES },
          },
        }),
      );
    });

    it('FR-003: a parent resolves to an empty audience (guardian access is grant-based)', async () => {
      prisma.student_guardians.findMany.mockResolvedValue([
        { student_id: 'stud-1' },
      ]);
      prisma.student_course_enrollments.findMany.mockResolvedValue([
        { course_id: 'crs-9' },
      ]);
      await expect(
        resolveMaterialAudienceForCaller(p(), 'guardian-user', TENANT, [
          APP_ROLES.PARENT,
        ]),
      ).resolves.toEqual({ classIds: [], courseIds: [] });
      expect(prisma.student_course_enrollments.findMany).not.toHaveBeenCalled();
    });

    it('returns an empty audience when the student row is absent', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      await expect(
        resolveMaterialAudienceForCaller(p(), 'u1', TENANT, [
          APP_ROLES.STUDENT,
        ]),
      ).resolves.toEqual({ classIds: [], courseIds: [] });
      expect(prisma.student_course_enrollments.findMany).not.toHaveBeenCalled();
    });

    it('returns an empty audience for a non-staff, non-learner role', async () => {
      await expect(
        resolveMaterialAudienceForCaller(p(), 'u1', TENANT, [
          APP_ROLES.COUNSELOR,
        ]),
      ).resolves.toEqual({ classIds: [], courseIds: [] });
      expect(prisma.student_course_enrollments.findMany).not.toHaveBeenCalled();
    });

    // Defensive `?? []`: a nullish driver result must yield no courses rather
    // than throwing inside the fan-out.
    it('treats a nullish course-enrolment result as no courses', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'stud-1' });
      prisma.student_course_enrollments.findMany.mockResolvedValue(undefined);
      await expect(
        resolveMaterialAudienceForCaller(p(), 'u1', TENANT, [
          APP_ROLES.STUDENT,
        ]),
      ).resolves.toEqual({ classIds: [], courseIds: [] });
    });
  });

  describe('materialAudienceWhere', () => {
    // Empty audience → NO clauses. Callers spread this into `where.OR`, and an
    // empty OR matches nothing, which is the fail-closed outcome they rely on.
    it('produces no clauses for an empty audience', () => {
      expect(materialAudienceWhere({ classIds: [], courseIds: [] })).toEqual(
        [],
      );
    });

    it('produces a class clause only when classes are present', () => {
      expect(
        materialAudienceWhere({ classIds: ['cls-a', 'cls-b'], courseIds: [] }),
      ).toEqual([{ class_id: { in: ['cls-a', 'cls-b'] } }]);
    });

    // The course clause pins `class_id: null`, so an enrolled COURSE cannot be
    // used to reach a material that is scoped to a class the learner is not in.
    it('pins class_id to null on the course clause', () => {
      expect(
        materialAudienceWhere({ classIds: [], courseIds: ['crs-1'] }),
      ).toEqual([{ class_id: null, course_id: { in: ['crs-1'] } }]);
    });

    it('unions both clauses when the learner has classes and courses', () => {
      expect(
        materialAudienceWhere({ classIds: ['cls-a'], courseIds: ['crs-1'] }),
      ).toEqual([
        { class_id: { in: ['cls-a'] } },
        { class_id: null, course_id: { in: ['crs-1'] } },
      ]);
    });
  });

  describe('studentAccessibleMaterialWhere', () => {
    it('FR-009: exposes exactly one learner-visible publication state', () => {
      expect(PUBLISHED_MATERIAL_WHERE).toEqual({
        publication_state: 'published',
      });
    });

    // The whole point of this predicate: a bare tenant UUID plus a guessed
    // material id must NOT be enough to write progress.
    it('returns null when the student has no class or course enrolment', async () => {
      await expect(
        studentAccessibleMaterialWhere(p(), TENANT, 'stud-1', 'mat-1'),
      ).resolves.toBeNull();
    });

    it('builds a tenant-scoped, visibility-gated where for an enrolled class', async () => {
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'cls-a' } },
      ]);
      await expect(
        studentAccessibleMaterialWhere(p(), TENANT, 'stud-1', 'mat-1'),
      ).resolves.toEqual({
        id: 'mat-1',
        tenant_id: TENANT,
        OR: [{ class_id: { in: ['cls-a'] } }],
        publication_state: 'published',
      });
    });

    it('accepts a course-only enrolment through the class_id-null clause', async () => {
      prisma.student_course_enrollments.findMany.mockResolvedValue([
        { course_id: 'crs-1' },
      ]);
      await expect(
        studentAccessibleMaterialWhere(p(), TENANT, 'stud-1', 'mat-1'),
      ).resolves.toEqual({
        id: 'mat-1',
        tenant_id: TENANT,
        OR: [{ class_id: null, course_id: { in: ['crs-1'] } }],
        publication_state: 'published',
      });
    });

    it('FR-009: never admits a draft, reviewed or withdrawn version', async () => {
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'cls-a' } },
      ]);
      const where = await studentAccessibleMaterialWhere(
        p(),
        TENANT,
        'stud-1',
        'mat-1',
      );
      expect(where).toMatchObject({ publication_state: 'published' });
      expect(JSON.stringify(where)).not.toContain('visibility');
    });

    it('resolves the audience for the given student only, inside the tenant', async () => {
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'cls-a' } },
      ]);
      await studentAccessibleMaterialWhere(p(), TENANT, 'stud-7', 'mat-1');
      expect(prisma.student_enrollments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            student_id: { in: ['stud-7'] },
          }),
        }),
      );
    });
  });

  // Guards the role list itself: adding a learner-facing role to
  // MATERIAL_STAFF_ROLES would silently grant tenant-wide material reads.
  it('keeps learner roles out of the tenant-wide staff set', () => {
    const learners: AppRole[] = [APP_ROLES.STUDENT, APP_ROLES.PARENT];
    for (const role of learners) {
      expect(hasTenantMaterialAccess([role])).toBe(false);
    }
  });
});
