import {
  AUDIENCE_ALL,
  AUDIENCE_CLASS,
  AUDIENCE_PARENTS,
  AUDIENCE_STAFF,
  AUDIENCE_STUDENTS,
  AUDIENCE_TEACHERS,
  NON_STAFF_AUDIENCES,
  audiencesForRoles,
  buildAudienceWhere,
  classScopeWhere,
  narrowAudiences,
  nonStaffFallbackAudienceWhere,
  notExpiredWhere,
  resolveViewerClassScope,
} from './announcement-audience.guard';
import { PrismaService } from '../prisma/prisma.service';

function mockPrisma() {
  return {
    user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    students: { findMany: jest.fn().mockResolvedValue([]) },
    student_guardians: { findMany: jest.fn().mockResolvedValue([]) },
    student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
  };
}
const asPrisma = (m: ReturnType<typeof mockPrisma>) =>
  m as unknown as PrismaService;

describe('announcement-audience.guard', () => {
  describe('audiencesForRoles', () => {
    it('never grants a student the staff/teachers audiences', () => {
      const a = audiencesForRoles(['student']);
      expect(a).toEqual(
        expect.arrayContaining([
          AUDIENCE_ALL,
          AUDIENCE_CLASS,
          AUDIENCE_STUDENTS,
        ]),
      );
      expect(a).not.toContain(AUDIENCE_STAFF);
      expect(a).not.toContain(AUDIENCE_TEACHERS);
      expect(a).not.toContain(AUDIENCE_PARENTS);
    });

    it('never grants a parent the staff/teachers audiences', () => {
      const a = audiencesForRoles(['parent']);
      expect(a).toContain(AUDIENCE_PARENTS);
      expect(a).not.toContain(AUDIENCE_STAFF);
      expect(a).not.toContain(AUDIENCE_TEACHERS);
      expect(a).not.toContain(AUDIENCE_STUDENTS);
    });

    it('grants teaching roles both teachers and staff', () => {
      const a = audiencesForRoles(['lecturer']);
      expect(a).toEqual(
        expect.arrayContaining([AUDIENCE_TEACHERS, AUDIENCE_STAFF]),
      );
      expect(a).not.toContain(AUDIENCE_STUDENTS);
    });

    it('grants non-teaching employed roles the staff audience', () => {
      expect(audiencesForRoles(['bursar'])).toContain(AUDIENCE_STAFF);
      expect(audiencesForRoles(['nurse'])).toContain(AUDIENCE_STAFF);
    });

    it('resolves role aliases (school_admin -> admin)', () => {
      expect(audiencesForRoles(['school_admin'])).toContain(AUDIENCE_STAFF);
    });

    it('fails closed on an unknown/garbage role', () => {
      expect(audiencesForRoles(['not_a_role', '', null as never])).toEqual([
        AUDIENCE_ALL,
        AUDIENCE_CLASS,
      ]);
    });

    it('unions multiple roles (parent who is also a student)', () => {
      const a = audiencesForRoles(['parent', 'student']);
      expect(a).toEqual(
        expect.arrayContaining([AUDIENCE_PARENTS, AUDIENCE_STUDENTS]),
      );
      expect(a).not.toContain(AUDIENCE_STAFF);
    });
  });

  describe('narrowAudiences', () => {
    it('returns the full set when nothing is requested', () => {
      expect(narrowAudiences(['all', 'students'])).toEqual(['all', 'students']);
    });

    it('narrows to the requested audience when entitled', () => {
      expect(narrowAudiences(['all', 'students'], 'students')).toEqual([
        'students',
      ]);
    });

    it('returns EMPTY (matches nothing) for an audience the caller lacks', () => {
      expect(narrowAudiences(['all', 'students'], 'staff')).toEqual([]);
    });
  });

  describe('notExpiredWhere', () => {
    it('accepts a null expiry or one strictly in the future', () => {
      const now = new Date('2026-07-24T00:00:00Z');
      expect(notExpiredWhere(now)).toEqual({
        OR: [{ expires_at: null }, { expires_at: { gt: now } }],
      });
    });
  });

  describe('classScopeWhere', () => {
    it('only allows untargeted rows when the caller has no enrolment', () => {
      expect(classScopeWhere([], [])).toEqual({
        OR: [{ target_class_id: null, target_grade_id: null }],
      });
    });

    it('adds class and grade branches when the caller is enrolled', () => {
      expect(classScopeWhere(['c1'], ['g1'])).toEqual({
        OR: [
          { target_class_id: null, target_grade_id: null },
          { target_class_id: { in: ['c1'] } },
          { target_grade_id: { in: ['g1'] } },
        ],
      });
    });

    it('omits the empty side (grade only)', () => {
      expect(classScopeWhere([], ['g1']).OR).toHaveLength(2);
    });
  });

  describe('resolveViewerClassScope', () => {
    it('short-circuits when the caller is neither a student nor a guardian', async () => {
      const p = mockPrisma();
      await expect(
        resolveViewerClassScope(asPrisma(p), 'u1', 't1'),
      ).resolves.toEqual({ classIds: [], gradeIds: [] });
      expect(p.student_enrollments.findMany).not.toHaveBeenCalled();
    });

    it('resolves the student caller own enrolment (class via class_sections.class_id)', async () => {
      const p = mockPrisma();
      p.students.findMany.mockResolvedValue([{ id: 's1' }]);
      p.student_enrollments.findMany.mockResolvedValue([
        { grade_level_id: 'g1', class_sections: { class_id: 'c1' } },
        { grade_level_id: 'g1', class_sections: { class_id: null } },
        { grade_level_id: null, class_sections: null },
      ]);
      await expect(
        resolveViewerClassScope(asPrisma(p), 'u1', 't1'),
      ).resolves.toEqual({ classIds: ['c1'], gradeIds: ['g1'] });
      expect(p.students.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        profile_id: 'u1',
        deleted_at: null,
      });
      expect(p.student_enrollments.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        student_id: { in: ['s1'] },
        deleted_at: null,
        status: { in: ['active', 'enrolled'] },
      });
    });

    it('resolves a guardian caller children via guardians.user_id', async () => {
      const p = mockPrisma();
      p.student_guardians.findMany.mockResolvedValue([
        { student_id: 's2' },
        { student_id: 's2' },
      ]);
      p.student_enrollments.findMany.mockResolvedValue([
        { grade_level_id: 'g9', class_sections: { class_id: 'c9' } },
      ]);
      await expect(
        resolveViewerClassScope(asPrisma(p), 'u1', 't1'),
      ).resolves.toEqual({ classIds: ['c9'], gradeIds: ['g9'] });
      expect(p.student_guardians.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        guardians: { user_id: 'u1', tenant_id: 't1' },
        students: { deleted_at: null },
      });
      // de-duplicated student ids
      expect(
        p.student_enrollments.findMany.mock.calls[0][0].where.student_id,
      ).toEqual({ in: ['s2'] });
    });

    it('INV-TRUTH-004: includes a self student row beyond the old pre-union cap', async () => {
      const p = mockPrisma();
      const students = [
        ...Array.from({ length: 50 }, (_, i) => ({ id: `old-self-${i}` })),
        { id: 'self-after-old-cap' },
      ];
      p.students.findMany.mockImplementation(async (args) =>
        args.take ? students.slice(0, args.take) : students,
      );
      p.student_enrollments.findMany.mockImplementation(async (args) =>
        args.where.student_id.in.includes('self-after-old-cap')
          ? [
              {
                grade_level_id: 'g-late',
                class_sections: { class_id: 'c-late' },
              },
            ]
          : [],
      );

      await expect(
        resolveViewerClassScope(asPrisma(p), 'u1', 't1'),
      ).resolves.toEqual({ classIds: ['c-late'], gradeIds: ['g-late'] });
    });

    it('INV-TRUTH-004: includes a guardian child beyond the old pre-union cap', async () => {
      const p = mockPrisma();
      const links = [
        ...Array.from({ length: 100 }, (_, i) => ({
          student_id: `old-child-${i}`,
        })),
        { student_id: 'child-after-old-cap' },
      ];
      p.student_guardians.findMany.mockImplementation(async (args) =>
        args.take ? links.slice(0, args.take) : links,
      );
      p.student_enrollments.findMany.mockImplementation(async (args) =>
        args.where.student_id.in.includes('child-after-old-cap')
          ? [
              {
                grade_level_id: 'g-late',
                class_sections: { class_id: 'c-late' },
              },
            ]
          : [],
      );

      await expect(
        resolveViewerClassScope(asPrisma(p), 'u1', 't1'),
      ).resolves.toEqual({ classIds: ['c-late'], gradeIds: ['g-late'] });
    });

    it('INV-TRUTH-004: aggregates an active enrolment beyond the old cap', async () => {
      const p = mockPrisma();
      p.students.findMany.mockResolvedValue([{ id: 's1' }]);
      const enrolments = [
        ...Array.from({ length: 200 }, () => ({
          grade_level_id: null,
          class_sections: { class_id: null },
        })),
        {
          grade_level_id: 'g-after-old-cap',
          class_sections: { class_id: 'c-after-old-cap' },
        },
      ];
      p.student_enrollments.findMany.mockImplementation(async (args) =>
        args.take ? enrolments.slice(0, args.take) : enrolments,
      );

      await expect(
        resolveViewerClassScope(asPrisma(p), 'u1', 't1'),
      ).resolves.toEqual({
        classIds: ['c-after-old-cap'],
        gradeIds: ['g-after-old-cap'],
      });
    });
  });

  describe('nonStaffFallbackAudienceWhere', () => {
    it('excludes staff/teachers audiences and expired rows', () => {
      const now = new Date('2026-07-24T00:00:00Z');
      const w = nonStaffFallbackAudienceWhere(now);
      expect(w.target_audience).toEqual({ in: NON_STAFF_AUDIENCES });
      expect(NON_STAFF_AUDIENCES).not.toContain(AUDIENCE_STAFF);
      expect(NON_STAFF_AUDIENCES).not.toContain(AUDIENCE_TEACHERS);
      expect(w.AND).toEqual([notExpiredWhere(now)]);
    });
  });

  describe('buildAudienceWhere', () => {
    it('staff: no audience restriction and no extra queries', async () => {
      const p = mockPrisma();
      await expect(
        buildAudienceWhere(asPrisma(p), {
          userId: 'u1',
          tenantId: 't1',
          isStaff: true,
        }),
      ).resolves.toEqual({});
      expect(p.user_roles.findMany).not.toHaveBeenCalled();
    });

    it('staff: an explicit filter still narrows', async () => {
      const p = mockPrisma();
      await expect(
        buildAudienceWhere(asPrisma(p), {
          userId: 'u1',
          tenantId: 't1',
          isStaff: true,
          requestedAudience: 'staff',
        }),
      ).resolves.toEqual({ target_audience: 'staff' });
    });

    it('student: derives the audience set from user_roles, TENANT-SCOPED', async () => {
      const p = mockPrisma();
      p.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      p.students.findMany.mockResolvedValue([{ id: 's1' }]);
      p.student_enrollments.findMany.mockResolvedValue([
        { grade_level_id: 'g1', class_sections: { class_id: 'c1' } },
      ]);
      const now = new Date('2026-07-24T00:00:00Z');

      const where = await buildAudienceWhere(asPrisma(p), {
        userId: 'u1',
        tenantId: 't1',
        isStaff: false,
        now,
      });

      expect(p.user_roles.findMany.mock.calls[0][0].where).toEqual({
        user_id: 'u1',
        tenant_id: 't1',
      });
      // Each role is read with the organization it applies to (INV-TENANCY-002).
      expect(p.user_roles.findMany.mock.calls[0][0].select).toEqual({
        role: true,
        organization_id: true,
      });
      const audiences = (where.target_audience as { in: string[] }).in;
      expect(audiences).toEqual([
        AUDIENCE_ALL,
        AUDIENCE_CLASS,
        AUDIENCE_STUDENTS,
      ]);
      expect(audiences).not.toContain(AUDIENCE_STAFF);
      expect(where.AND).toEqual([
        notExpiredWhere(now),
        classScopeWhere(['c1'], ['g1']),
      ]);
    });

    it('INV-TRUTH-004: derives audiences from a role beyond the old cap', async () => {
      const p = mockPrisma();
      const roles = [
        ...Array.from({ length: 100 }, () => ({ role: 'student' })),
        { role: 'parent' },
      ];
      p.user_roles.findMany.mockImplementation(async (args) =>
        args.take ? roles.slice(0, args.take) : roles,
      );

      const where = await buildAudienceWhere(asPrisma(p), {
        userId: 'u1',
        tenantId: 't1',
        isStaff: false,
      });

      expect((where.target_audience as { in: string[] }).in).toContain(
        AUDIENCE_PARENTS,
      );
    });

    it('INV-TENANCY-002: a role held only in another branch never widens this branch', async () => {
      const p = mockPrisma();
      p.user_roles.findMany.mockResolvedValue([
        { role: 'student', organization_id: 'org-A' },
        { role: 'parent', organization_id: 'org-B' },
      ]);
      const where = await buildAudienceWhere(asPrisma(p), {
        userId: 'u1',
        tenantId: 't1',
        isStaff: false,
        organizationId: 'org-A',
      });
      const audiences = (where.target_audience as { in: string[] }).in;
      expect(audiences).toEqual([
        AUDIENCE_ALL,
        AUDIENCE_CLASS,
        AUDIENCE_STUDENTS,
      ]);
      expect(audiences).not.toContain(AUDIENCE_PARENTS);
    });

    it('student asking for target_audience=staff gets an EMPTY audience set (widening blocked)', async () => {
      const p = mockPrisma();
      p.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      const where = await buildAudienceWhere(asPrisma(p), {
        userId: 'u1',
        tenantId: 't1',
        isStaff: false,
        requestedAudience: 'staff',
      });
      expect(where.target_audience).toEqual({ in: [] });
    });

    it('non-staff with no roles in this tenant sees only untargeted bulletins', async () => {
      const p = mockPrisma();
      const where = await buildAudienceWhere(asPrisma(p), {
        userId: 'u1',
        tenantId: 't1',
        isStaff: false,
      });
      expect(where.target_audience).toEqual({
        in: [AUDIENCE_ALL, AUDIENCE_CLASS],
      });
      expect((where.AND as unknown[])[1]).toEqual(classScopeWhere([], []));
    });

    it('defaults now to the current clock when not injected', async () => {
      const p = mockPrisma();
      p.user_roles.findMany.mockResolvedValue([{ role: 'parent' }]);
      const where = await buildAudienceWhere(asPrisma(p), {
        userId: 'u1',
        tenantId: 't1',
        isStaff: false,
      });
      const expiry = (where.AND as { OR: { expires_at: unknown }[] }[])[0];
      expect(expiry.OR[1].expires_at).toEqual({ gt: expect.any(Date) });
    });
  });
});
