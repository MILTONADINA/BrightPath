import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { PrismaService } from '../prisma/prisma.service';
import { CourseOfferingsQueryDto } from './dto/university-courses-read.dto';
import {
  DVCPendingKind,
  DVCPendingQueryDto,
} from './dto/dvc-pending-query.dto';
import { UniversityChairController } from './university-chair.controller';
import {
  universityRoleNames,
  type UniversityAuthorizationContext,
} from './university-authorization-context.helper';
import { emptyCourseOfferingPage } from './university-course-offerings-page.helper';
import { UniversityDashboardService } from './university-dashboard.service';
import { deanSections, deanStats } from './university-dean-dashboard.helper';
import { UniversityDepartmentsService } from './university-departments.service';
import { UniversityDVCPendingController } from './university-dvc-pending.controller';
import {
  assertUniversityExamStaffScope,
  assertUniversityExamStudentScope,
  listUniversityExamRegistrations,
} from './university-exam-organization.helper';
import {
  createExamRegistration,
  createExamTimetable,
} from './university-exam-write.helper';
import { UniversityFacultyDirectoryController } from './university-faculty-directory.controller';
import { assertInstructorInOrganization } from './university-fk-guards';
import {
  assertTenantWideUniversityWriter,
  resolveUniversityLeaderScope,
} from './university-leader-scope.helper';
import { UniversityStructurePagesController } from './university-structure-pages.controller';
import { UniversityService } from './university.service';

function organizationContext(
  organizationIds: string[] = ['school-a'],
): UniversityAuthorizationContext {
  return {
    tenantId: 'tenant-a',
    userId: 'user-a',
    roleRows: organizationIds.map((organization_id) => ({
      role: 'admin',
      organization_id,
    })),
    organizationScope: { tenantWide: false, organizationIds },
  };
}

function leaderPrisma() {
  return {
    staff: { findFirst: jest.fn().mockResolvedValue(null) },
    faculties: { findMany: jest.fn().mockResolvedValue([]) },
    academic_departments: { findMany: jest.fn().mockResolvedValue([]) },
  } as unknown as PrismaService;
}

describe('university coverage contracts', () => {
  describe('organization-paired leadership scope', () => {
    it('limits an organization-scoped institution role to faculties in that organization', async () => {
      const prisma = leaderPrisma();
      (prisma.faculties.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'faculty-a',
          created_at: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]);
      (prisma.academic_departments.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'department-a',
          created_at: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]);

      const scope = await resolveUniversityLeaderScope(
        prisma,
        'tenant-a',
        'admin-a',
        [{ role: 'admin', organization_id: 'school-a' }],
      );

      expect(scope).toEqual({
        tenantWide: false,
        facultyIds: ['faculty-a'],
        departmentIds: ['department-a'],
      });
      expect(prisma.faculties.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-a',
            organization_id: { in: ['school-a'] },
            is_active: true,
          },
        }),
      );
    });

    it('pairs a scoped chair role with the faculty organization on both chair aliases', async () => {
      const prisma = leaderPrisma();
      (prisma.academic_departments.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'department-a',
          created_at: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]);

      await resolveUniversityLeaderScope(prisma, 'tenant-a', 'chair-a', [
        { role: 'department_chair', organization_id: 'school-a' },
      ]);

      expect(prisma.academic_departments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              {
                chair_id: 'chair-a',
                faculties: { organization_id: { in: ['school-a'] } },
              },
              {
                deputy_chair_id: 'chair-a',
                faculties: { organization_id: { in: ['school-a'] } },
              },
            ],
          }),
        }),
      );
    });

    it('applies an organization-scoped dean grant to the canonical faculty lookup', async () => {
      const prisma = leaderPrisma();
      (prisma.staff.findFirst as jest.Mock).mockResolvedValue({
        id: 'staff-a',
      });
      (prisma.faculties.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'faculty-a',
          created_at: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]);
      (prisma.academic_departments.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'department-a',
          created_at: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]);

      await resolveUniversityLeaderScope(prisma, 'tenant-a', 'dean-a', [
        { role: 'dean', organization_id: 'school-a' },
      ]);

      expect(prisma.faculties.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-a',
            dean_id: 'staff-a',
            organization_id: { in: ['school-a'] },
          }),
        }),
      );
    });

    it('admits only tenant-wide university roles to institution-wide writes', () => {
      expect(() =>
        assertTenantWideUniversityWriter(['department_chair']),
      ).toThrow(ForbiddenException);
      expect(() =>
        assertTenantWideUniversityWriter(['registrar']),
      ).not.toThrow();
    });

    it('returns no invented label when a scoped department has no name', async () => {
      const prisma = {
        academic_departments: {
          findMany: jest.fn((args) =>
            Promise.resolve(
              args.select?.created_at
                ? [
                    {
                      id: 'department-a',
                      created_at: new Date('2026-01-01T00:00:00.000Z'),
                    },
                  ]
                : [{ name: null }],
            ),
          ),
          count: jest.fn().mockResolvedValue(1),
        },
        staff: { count: jest.fn().mockResolvedValue(0) },
        students: { count: jest.fn().mockResolvedValue(0) },
        university_courses: { count: jest.fn().mockResolvedValue(0) },
        academic_programs: { count: jest.fn().mockResolvedValue(0) },
      } as unknown as PrismaService;

      await expect(
        deanStats(prisma, 'tenant-a', 'chair-a', ['department_chair']),
      ).resolves.toMatchObject({ scopeLabel: null });
    });

    it('returns an empty dean section period when no current semester exists', async () => {
      const prisma = {
        academic_years: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'year-a',
            name: '2026',
          }),
        },
        semesters: { findFirst: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;

      await expect(
        deanSections(prisma, 'tenant-a', 'admin-a', ['admin']),
      ).resolves.toEqual({ items: [], total: 0, period: null });
    });
  });

  describe('exam organization boundaries', () => {
    it('uses the organization-scoped SQL path and retains both optional filters', async () => {
      const marker = [{ id: 'registration-a' }];
      const prisma = {
        $queryRaw: jest.fn().mockResolvedValue(marker),
      } as unknown as PrismaService;

      const result = await listUniversityExamRegistrations(
        prisma,
        organizationContext(['school-a', 'school-b']),
        { examPeriodId: 'period-a', studentId: 'student-a' },
      );

      expect(result).toBe(marker);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      const statement = (prisma.$queryRaw as jest.Mock).mock.calls[0][0];
      expect(statement.strings.join(' ')).toContain(
        'INNER JOIN "public"."students"',
      );
      expect(statement.strings.join(' ')).toContain('LIMIT 100');
      expect(statement.values).toEqual(
        expect.arrayContaining([
          'tenant-a',
          'school-a',
          'school-b',
          'period-a',
          'student-a',
        ]),
      );
    });

    it('returns only an active staff row in the caller organization', async () => {
      const prisma = {
        staff: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'staff-a',
            organization_id: 'school-a',
          }),
        },
      } as unknown as PrismaService;

      await expect(
        assertUniversityExamStaffScope(
          prisma,
          organizationContext(),
          'staff-a',
        ),
      ).resolves.toEqual({ id: 'staff-a', organization_id: 'school-a' });
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'staff-a',
          tenant_id: 'tenant-a',
          deleted_at: null,
          employment_status: { in: ['active', 'probation', 'on_leave'] },
        },
        select: { id: true, organization_id: true },
      });
    });

    it('fails closed when the requested invigilator is not active in the tenant', async () => {
      const prisma = {
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;

      await expect(
        assertUniversityExamStaffScope(
          prisma,
          organizationContext(),
          'missing-staff',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('requires tenant-wide authority when a registration has no student anchor', async () => {
      await expect(
        assertUniversityExamStudentScope(
          {} as PrismaService,
          organizationContext(),
          undefined,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('preserves non-uniqueness database failures from exam registration writes', async () => {
      const databaseFailure = new Error('database unavailable');
      const prisma = {
        university_exam_registrations: {
          create: jest.fn().mockRejectedValue(databaseFailure),
        },
      } as unknown as PrismaService;

      await expect(
        createExamRegistration(
          prisma,
          'tenant-a',
          {
            exam_period_id: 'period-a',
            course_registration_id: 'course-registration-a',
          },
          {
            registered_instant: new Date('2026-09-01T09:00:00.000Z'),
            registered_local_time: new Date('2026-09-01T09:00:00.000Z'),
            clock_timezone: 'UTC',
            calendar_id: 'gregorian',
            clock_source: 'server_utc',
            period_version: 1,
          },
        ),
      ).rejects.toBe(databaseFailure);
    });

    it('preserves non-uniqueness database failures from timetable writes', async () => {
      const databaseFailure = new Error('database unavailable');
      const prisma = {
        university_exam_timetable: {
          create: jest.fn().mockRejectedValue(databaseFailure),
          findFirst: jest.fn(),
        },
      } as unknown as PrismaService;

      await expect(
        createExamTimetable(
          prisma,
          'tenant-a',
          {
            exam_period_id: 'period-a',
            course_offering_id: 'offering-a',
            exam_date: '2026-09-01',
            start_time: '09:00',
            end_time: '11:00',
          },
          new Date('2026-09-01T09:00:00.000Z'),
          new Date('2026-09-01T11:00:00.000Z'),
          {
            school_timezone: 'UTC',
            calendar_id: 'gregorian',
            start_instant: new Date('2026-09-01T09:00:00.000Z'),
            end_instant: new Date('2026-09-01T11:00:00.000Z'),
          },
        ),
      ).rejects.toBe(databaseFailure);
      expect(prisma.university_exam_timetable.findFirst).not.toHaveBeenCalled();
    });

    it('allows an explicit instructor assignment to be cleared without a lookup', async () => {
      const prisma = {
        staff: { findFirst: jest.fn() },
        user_roles: { findFirst: jest.fn() },
      } as unknown as PrismaService;

      await expect(
        assertInstructorInOrganization(prisma, 'tenant-a', 'school-a', null),
      ).resolves.toBeUndefined();
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
      expect(prisma.user_roles.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('authorization, DTO, controller, and facade contracts', () => {
    it('deduplicates role names without losing their authorization order', () => {
      expect(
        universityRoleNames({
          ...organizationContext(),
          roleRows: [
            { role: 'admin', organization_id: 'school-a' },
            { role: 'dean', organization_id: 'school-a' },
            { role: 'admin', organization_id: 'school-b' },
          ],
        }),
      ).toEqual(['admin', 'dean']);
    });

    it('coerces and validates university pagination query strings', async () => {
      const pending = plainToInstance(DVCPendingQueryDto, {
        page: '3',
        limit: '100',
      });
      const offerings = plainToInstance(CourseOfferingsQueryDto, {
        page: '2',
        limit: '25',
      });

      expect(await validate(pending)).toHaveLength(0);
      expect(pending).toMatchObject({ page: 3, limit: 100 });
      expect(await validate(offerings)).toHaveLength(0);
      expect(offerings).toMatchObject({ page: 2, limit: 25 });
    });

    it('normalizes an empty offering result with bounded pagination metadata', () => {
      expect(emptyCourseOfferingPage({ page: 4, limit: 500 })).toEqual({
        data: [],
        meta: { total: 0, page: 4, limit: 100, hasMore: false },
        summary: {
          totalOfferings: 0,
          totalCredits: 0,
          totalEnrolled: 0,
          totalCapacity: 0,
        },
      });
    });

    it('passes one guard-derived context to both faculty directory operations', async () => {
      const service = {
        getFacultiesSimple: jest.fn().mockResolvedValue(['faculties']),
        getPotentialDeans: jest.fn().mockResolvedValue(['deans']),
      };
      const controller = new UniversityFacultyDirectoryController(
        service as never,
      );
      const request = {
        user: { sub: 'admin-a', tenant_id: 'tenant-a' },
        authorizedRoleRows: [{ role: 'admin', organization_id: null }],
      } as RoleScopedRequest;

      await expect(controller.getFacultiesSimple(request)).resolves.toEqual([
        'faculties',
      ]);
      await expect(controller.getPotentialDeans(request)).resolves.toEqual([
        'deans',
      ]);
      expect(service.getFacultiesSimple).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: 'tenant-a', userId: 'admin-a' }),
      );
      expect(service.getPotentialDeans).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: 'tenant-a', userId: 'admin-a' }),
      );
    });

    it('forwards structure and DVC pages with the JWT tenant and validated query', async () => {
      const pages = {
        faculties: jest.fn().mockResolvedValue('faculty-page'),
        departments: jest.fn().mockResolvedValue('department-page'),
      };
      const structure = new UniversityStructurePagesController(pages as never);
      const query = { limit: 20 };
      const request = { user: { tenant_id: 'tenant-a' } } as never;

      await expect(structure.faculties(request, query)).resolves.toBe(
        'faculty-page',
      );
      await expect(structure.departments(request, query)).resolves.toBe(
        'department-page',
      );
      expect(pages.faculties).toHaveBeenCalledWith('tenant-a', query, []);
      expect(pages.departments).toHaveBeenCalledWith('tenant-a', query, []);

      const dashboard = {
        getDVCPending: jest.fn().mockResolvedValue('pending-page'),
      };
      const dvc = new UniversityDVCPendingController(dashboard as never);
      const dvcRequest = {
        user: { sub: 'dvc-a', tenant_id: 'tenant-a' },
        authorizedRoleRows: [{ role: 'admin', organization_id: null }],
      } as never;
      await expect(
        dvc.getPending(dvcRequest, DVCPendingKind.RESEARCH, { page: 2 }),
      ).resolves.toBe('pending-page');
      expect(dashboard.getDVCPending).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: 'tenant-a',
          organizationScope: { tenantWide: true, organizationIds: [] },
        }),
        DVCPendingKind.RESEARCH,
        { page: 2 },
      );
    });

    it('forwards chair page queries through both controller and facade layers', async () => {
      const departments = {
        getDeptCoursesPage: jest.fn().mockResolvedValue('course-page'),
        getDeptStaffPage: jest.fn().mockResolvedValue('staff-page'),
      };
      const service = new UniversityService(
        {} as never,
        {} as never,
        departments as never,
        {} as never,
        {} as never,
        {} as never,
      );
      const controller = new UniversityChairController(service);
      const request = {
        user: { sub: 'chair-a', tenant_id: 'tenant-a' },
        userRoles: ['department_chair'],
      } as never;
      const query = { limit: 10 };

      await expect(controller.getDeptCoursesPage(request, query)).resolves.toBe(
        'course-page',
      );
      await expect(controller.getDeptStaffPage(request, query)).resolves.toBe(
        'staff-page',
      );
      expect(departments.getDeptCoursesPage).toHaveBeenCalledWith(
        'tenant-a',
        'chair-a',
        ['department_chair'],
        query,
      );
      expect(departments.getDeptStaffPage).toHaveBeenCalledWith(
        'tenant-a',
        'chair-a',
        ['department_chair'],
        query,
      );
    });

    it('keeps department page delegates tenant-scoped for tenant-wide readers', async () => {
      const prisma = {
        university_courses: {
          findMany: jest.fn().mockResolvedValue([{ id: 'course-a' }]),
          count: jest.fn().mockResolvedValue(1),
        },
        staff: {
          findMany: jest.fn().mockResolvedValue([{ id: 'staff-a' }]),
          count: jest.fn().mockResolvedValue(1),
        },
      } as unknown as PrismaService;
      const departments = new UniversityDepartmentsService(prisma);

      await expect(
        departments.getDeptCoursesPage('tenant-a', 'admin-a', ['admin'], {
          limit: 10,
        }),
      ).resolves.toMatchObject({
        items: [{ id: 'course-a' }],
        pageInfo: { total: 1, hasMore: false },
      });
      await expect(
        departments.getDeptStaffPage('tenant-a', 'admin-a', ['admin'], {
          limit: 10,
        }),
      ).resolves.toMatchObject({
        items: [{ id: 'staff-a' }],
        pageInfo: { total: 1, hasMore: false },
      });
      expect(prisma.university_courses.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-a', retired_at: null },
        }),
      );
      expect(prisma.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-a', deleted_at: null },
        }),
      );
    });

    it('exposes the DVC research queue through the dashboard service boundary', async () => {
      const prisma = {
        research_projects: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'research-a',
              proposal_date: new Date('2026-01-01T00:00:00.000Z'),
              submission_date: null,
            },
          ]),
          count: jest.fn().mockResolvedValue(1),
        },
      } as unknown as PrismaService;
      const dashboard = new UniversityDashboardService(prisma);

      await expect(
        dashboard.getDVCPending(
          {
            tenantId: 'tenant-a',
            userId: 'dvc-a',
            roleRows: [{ role: 'admin', organization_id: null }],
            organizationScope: { tenantWide: true, organizationIds: [] },
          },
          'research',
          { page: 1, limit: 25 },
        ),
      ).resolves.toMatchObject({
        items: [{ id: 'research-a' }],
        meta: { page: 1, limit: 25, total: 1, hasMore: false },
      });
    });
  });
});
