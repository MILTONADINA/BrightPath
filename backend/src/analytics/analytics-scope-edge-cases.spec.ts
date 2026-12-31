import {
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../auth/authenticated-request.interface';
import { PrismaService } from '../prisma/prisma.service';
import {
  analyticsAccessContext,
  analyticsOrganizationSql,
  analyticsOrganizationWhere,
  assertAnalyticsClassSectionAccess,
  assertAnalyticsStudentAccess,
  type AnalyticsAccessContext,
} from './analytics-access-scope.helper';
import { scopedKcseRows } from './kcse-analytics-scope.helper';
import { getScopedNetworkAnalytics } from './network-analytics-scope.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const TENANT = '00000000-0000-4000-8000-000000000010';
const SCHOOL = '00000000-0000-4000-8000-00000000000a';
const OTHER_SCHOOL = '00000000-0000-4000-8000-00000000000b';

function context(
  role = 'teacher',
  organizationId: string | null = SCHOOL,
): AnalyticsAccessContext {
  return {
    tenantId: TENANT,
    userId: 'user-1',
    authorizedRoleRows: [{ role, organization_id: organizationId }],
    organizationScope: {
      tenantWide: organizationId === null,
      organizationIds: organizationId === null ? [] : [organizationId],
    },
  };
}

function sqlShape(sql: Prisma.Sql): {
  strings: readonly string[];
  values: unknown[];
} {
  return sql as unknown as {
    strings: readonly string[];
    values: unknown[];
  };
}

describe('analytics authorization edge contracts', () => {
  it('builds a context only from a tenant-bound authorizing role row', () => {
    expect(() => analyticsAccessContext(undefined)).toThrow(ForbiddenException);
    expect(() =>
      analyticsAccessContext({
        user: { sub: 'user-1' },
        authorizedRoleRows: [{ role: 'admin', organization_id: SCHOOL }],
      }),
    ).toThrow(ForbiddenException);
    expect(() =>
      analyticsAccessContext({
        user: { tenant_id: TENANT, sub: 'user-1' },
        authorizedRoleRows: [],
      } as unknown as Parameters<typeof analyticsAccessContext>[0]),
    ).toThrow(ForbiddenException);

    expect(
      analyticsAccessContext({
        user: { tenant_id: TENANT, sub: 'user-1' },
        authorizedRoleRows: [
          { role: 'admin', organization_id: SCHOOL },
          { role: 'owner', organization_id: null },
        ],
      } as unknown as Parameters<typeof analyticsAccessContext>[0]),
    ).toEqual({
      tenantId: TENANT,
      userId: 'user-1',
      authorizedRoleRows: [
        { role: 'admin', organization_id: SCHOOL },
        { role: 'owner', organization_id: null },
      ],
      organizationScope: { tenantWide: true, organizationIds: [SCHOOL] },
    });
  });

  it('refuses a context with no authenticated user id instead of coercing it to an empty string', () => {
    const withoutSub: AuthUser = { sub: 'user-1', tenant_id: TENANT };
    Reflect.deleteProperty(withoutSub, 'sub');
    for (const user of [
      withoutSub,
      { sub: '', tenant_id: TENANT } satisfies AuthUser,
    ]) {
      expect(() =>
        analyticsAccessContext({
          user,
          authorizedRoleRows: [{ role: 'admin', organization_id: SCHOOL }],
        }),
      ).toThrow(UnauthorizedException);
    }
  });

  it('emits fail-closed organization predicates for Prisma and raw SQL', () => {
    const tenantWide = { tenantWide: true, organizationIds: [] };
    const schoolOnly = { tenantWide: false, organizationIds: [SCHOOL] };
    const noSchools = { tenantWide: false, organizationIds: [] };

    expect(analyticsOrganizationWhere(tenantWide)).toEqual({});
    expect(analyticsOrganizationWhere(schoolOnly)).toEqual({
      organization_id: { in: [SCHOOL] },
    });
    expect(analyticsOrganizationWhere(schoolOnly, true)).toEqual({
      OR: [{ organization_id: { in: [SCHOOL] } }, { organization_id: null }],
    });

    expect(
      sqlShape(analyticsOrganizationSql(tenantWide, 's.organization_id')),
    ).toEqual(sqlShape(Prisma.empty));
    expect(() =>
      analyticsOrganizationSql(schoolOnly, 's.organization_id; DROP TABLE x'),
    ).toThrow('Unsafe analytics organization column');
    expect(
      sqlShape(
        analyticsOrganizationSql(noSchools, 's.organization_id'),
      ).strings.join(''),
    ).toContain('AND FALSE');

    const scoped = sqlShape(
      analyticsOrganizationSql(schoolOnly, 's.organization_id'),
    );
    expect(scoped.strings.join('')).toContain('s.organization_id IN');
    expect(scoped.values).toContain(SCHOOL);

    const includingGlobal = sqlShape(
      analyticsOrganizationSql(schoolOnly, 's.organization_id', true),
    );
    expect(includingGlobal.strings.join('')).toContain(
      'OR s.organization_id IS NULL',
    );
    expect(includingGlobal.values).toContain(SCHOOL);
  });

  it('rejects missing learners and empty teacher enrolment scope', async () => {
    await expect(
      assertAnalyticsStudentAccess(
        {
          students: { findFirst: jest.fn().mockResolvedValue(null) },
        } as unknown as PrismaService,
        context('admin'),
        'missing-student',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    const student = {
      id: 'student-1',
      organization_id: SCHOOL,
      first_name: 'A',
      last_name: 'Learner',
    };
    await expect(
      assertAnalyticsStudentAccess(
        {
          students: { findFirst: jest.fn().mockResolvedValue(student) },
          student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
        } as unknown as PrismaService,
        context(),
        student.id,
      ),
    ).rejects.toThrow('students you teach');
  });

  it('accepts a teacher through a server-owned homeroom relationship', async () => {
    const student = {
      id: 'student-1',
      organization_id: SCHOOL,
      first_name: 'A',
      last_name: 'Learner',
    };
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(student) },
      student_enrollments: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { class_section_id: 'section-1' },
            { class_section_id: 'section-1' },
          ]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
      class_sections: {
        findFirst: jest.fn().mockResolvedValue({ id: 'section-1' }),
      },
      timetable_entries: { findFirst: jest.fn().mockResolvedValue(null) },
      class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    staffedAt(prisma, SCHOOL, OTHER_SCHOOL);

    await expect(
      assertAnalyticsStudentAccess(
        prisma as unknown as PrismaService,
        context(),
        student.id,
      ),
    ).resolves.toEqual(student);
    expect(prisma.class_sections.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          id: { in: ['section-1'] },
        }),
      }),
    );
  });

  it('preserves non-teaching authority and program-owned class sections', async () => {
    const student = {
      id: 'student-1',
      organization_id: SCHOOL,
      first_name: 'A',
      last_name: 'Learner',
    };
    await expect(
      assertAnalyticsStudentAccess(
        {
          students: { findFirst: jest.fn().mockResolvedValue(student) },
        } as unknown as PrismaService,
        context('admin'),
        student.id,
      ),
    ).resolves.toEqual(student);

    await expect(
      assertAnalyticsClassSectionAccess(
        {
          class_sections: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'section-1',
              classes: null,
              programs: { organization_id: SCHOOL },
            }),
          },
        } as unknown as PrismaService,
        context('admin'),
        'section-1',
      ),
    ).resolves.toBeUndefined();
  });

  it('rejects missing class sections and role rows with no effective role', async () => {
    await expect(
      assertAnalyticsClassSectionAccess(
        {
          class_sections: { findFirst: jest.fn().mockResolvedValue(null) },
        } as unknown as PrismaService,
        context(),
        'missing-section',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    const noEffectiveRole = context('not-a-real-role');
    await expect(
      assertAnalyticsStudentAccess(
        {
          students: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'student-1',
              organization_id: SCHOOL,
              first_name: 'A',
              last_name: 'Learner',
            }),
          },
        } as unknown as PrismaService,
        noEffectiveRole,
        'student-1',
      ),
    ).rejects.toThrow('No role authorizes this student');
  });
});

describe('analytics cohort and network scope edges', () => {
  it('filters a KCSE cohort through the caller school without dropping duplicates', async () => {
    const rows = [
      {
        student_id: 'student-1',
        subject_id: 'subject-1',
        mean_score: null,
        grade: 'A',
        points: 12,
        stream: '4A',
      },
      {
        student_id: 'student-1',
        subject_id: 'subject-2',
        mean_score: null,
        grade: 'B',
        points: 10,
        stream: '4A',
      },
      {
        student_id: 'student-2',
        subject_id: 'subject-1',
        mean_score: null,
        grade: 'C',
        points: 7,
        stream: '4B',
      },
      {
        student_id: null,
        subject_id: 'subject-1',
        mean_score: null,
        grade: null,
        points: null,
        stream: null,
      },
    ];
    const prisma = {
      kcse_results: { findMany: jest.fn().mockResolvedValue(rows) },
      students: {
        findMany: jest.fn().mockResolvedValue([{ id: 'student-1' }]),
      },
    };
    staffedAt(prisma, SCHOOL, OTHER_SCHOOL);

    await expect(
      scopedKcseRows(
        prisma as unknown as PrismaService,
        TENANT,
        2025,
        context('admin'),
      ),
    ).resolves.toEqual(rows.slice(0, 2));
    expect(prisma.students.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        id: { in: ['student-1', 'student-2'] },
        deleted_at: null,
        organization_id: { in: [SCHOOL] },
      },
      select: { id: true },
      take: 2,
    });
  });

  it('returns no scoped KCSE rows when the cohort has no learner identities', async () => {
    const prisma = {
      kcse_results: {
        findMany: jest.fn().mockResolvedValue([
          {
            student_id: null,
            subject_id: null,
            mean_score: null,
            grade: null,
            points: null,
            stream: null,
          },
        ]),
      },
      students: { findMany: jest.fn() },
    };
    staffedAt(prisma, SCHOOL, OTHER_SCHOOL);
    await expect(
      scopedKcseRows(
        prisma as unknown as PrismaService,
        TENANT,
        2025,
        context('admin'),
      ),
    ).resolves.toEqual([]);
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });

  it('fails closed for missing network authorizers and unresolved tenants', async () => {
    await expect(
      getScopedNetworkAnalytics({} as PrismaService, 'user-1', SCHOOL, {
        tenantId: TENANT,
        authorizedRoleRows: [{ role: 'teacher', organization_id: SCHOOL }],
      }),
    ).rejects.toThrow('No role row authorizes organization analytics');

    await expect(
      getScopedNetworkAnalytics({} as PrismaService, 'user-1', SCHOOL, {
        authorizedRoleRows: [{ role: 'owner', organization_id: SCHOOL }],
      }),
    ).rejects.toThrow('Tenant context is required');

    await expect(
      getScopedNetworkAnalytics(
        {
          profiles: { findUnique: jest.fn().mockResolvedValue(null) },
        } as unknown as PrismaService,
        'user-1',
        SCHOOL,
      ),
    ).rejects.toThrow('Tenant context is required');
  });

  it('rejects unresolved global targets and tenant-bound organization misses', async () => {
    await expect(
      getScopedNetworkAnalytics(
        {
          organizations: { findFirst: jest.fn().mockResolvedValue(null) },
        } as unknown as PrismaService,
        'platform-user',
        SCHOOL,
        {
          authorizedRoleRows: [
            { role: 'platform_admin', organization_id: null },
          ],
        },
      ),
    ).rejects.toThrow('Organization not found');

    await expect(
      getScopedNetworkAnalytics(
        {
          organizations: { findFirst: jest.fn().mockResolvedValue(null) },
        } as unknown as PrismaService,
        'owner-user',
        SCHOOL,
        {
          tenantId: TENANT,
          authorizedRoleRows: [{ role: 'owner', organization_id: SCHOOL }],
        },
      ),
    ).rejects.toThrow('Organization not found');
  });

  it('uses the internally resolved tenant and same-row role scope for legacy callers', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'owner', organization_id: SCHOOL }]),
      },
      tenants: { count: jest.fn().mockResolvedValue(1) },
      schools: { count: jest.fn().mockResolvedValue(3) },
      students: { count: jest.fn().mockResolvedValue(42) },
    };
    staffedAt(prisma, SCHOOL, OTHER_SCHOOL);

    await expect(
      getScopedNetworkAnalytics(
        prisma as unknown as PrismaService,
        'owner-user',
        SCHOOL,
      ),
    ).resolves.toEqual({ tenants: 1, schools: 3, totalStudents: 42 });
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: 'owner-user', tenant_id: TENANT },
      }),
    );
  });

  it('does not let one school role read another school network', async () => {
    await expect(
      getScopedNetworkAnalytics(
        {} as PrismaService,
        'owner-user',
        OTHER_SCHOOL,
        {
          tenantId: TENANT,
          authorizedRoleRows: [{ role: 'owner', organization_id: SCHOOL }],
        },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
