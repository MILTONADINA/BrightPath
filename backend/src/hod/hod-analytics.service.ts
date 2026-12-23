import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  HOD_ANALYTICS_CAP as CAP,
  resolveHeadedDepartment,
} from './hod-analytics.helper';
import type {
  DepartmentCourseDetailed,
  DepartmentAnalyticsCourse,
  DepartmentCoverageItem,
} from './hod-analytics.types';
import { requireHodAppliedSchema } from './hod-applied-schema.helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { assessmentAtSchools } from './grade-row-school.helper';

/**
 * HOD department analytics: courses (detailed + minimal) and assessment
 * coverage. Every query is tenant-scoped from the caller's profile; a plain HOD
 * is object-level confined to a department they head.
 *
 * Subjects carry an authoritative department_id; category remains the
 * independent core/elective/co-curricular classification.
 */
@Injectable()
export class HodAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async coursesDetailed(
    userId: string,
    departmentId: string,
    roles?: string[],
    roleRows: readonly ActorRoleRow[] = [],
  ): Promise<DepartmentCourseDetailed[]> {
    const d = await resolveHeadedDepartment(
      this.prisma,
      userId,
      departmentId,
      roles,
      roleRows,
    );
    if (!d) return [];
    const rows = await requireHodAppliedSchema('HOD course analytics', () =>
      this.prisma.subjects.findMany({
        where: { tenant_id: d.tenantId, department_id: departmentId },
        select: {
          id: true,
          code: true,
          name: true,
          description: true,
          is_active: true,
        },
        orderBy: { name: 'asc' },
        take: CAP,
      }),
    );
    return rows.map((s) => ({
      id: s.id,
      code: s.code,
      name: s.name,
      description: s.description ?? undefined,
      status: s.is_active ? 'active' : 'inactive',
    }));
  }

  async coursesList(
    userId: string,
    departmentId: string,
    roles?: string[],
    roleRows: readonly ActorRoleRow[] = [],
  ): Promise<DepartmentAnalyticsCourse[]> {
    const d = await resolveHeadedDepartment(
      this.prisma,
      userId,
      departmentId,
      roles,
      roleRows,
    );
    if (!d) return [];
    const rows = await requireHodAppliedSchema('HOD course analytics', () =>
      this.prisma.subjects.findMany({
        where: { tenant_id: d.tenantId, department_id: departmentId },
        select: { id: true, name: true, code: true },
        orderBy: { name: 'asc' },
        take: CAP,
      }),
    );
    return rows.map((s) => ({ id: s.id, name: s.name, code: s.code }));
  }

  async coverage(
    userId: string,
    departmentId: string,
    roles?: string[],
    roleRows: readonly ActorRoleRow[] = [],
  ): Promise<DepartmentCoverageItem[]> {
    const d = await resolveHeadedDepartment(
      this.prisma,
      userId,
      departmentId,
      roles,
      roleRows,
    );
    if (!d) return [];
    // Feature 30 FR-073: assessments of the department's school only.
    const atSchool = assessmentAtSchools(
      d.organizationId ? [d.organizationId] : [],
    );
    const subs = await requireHodAppliedSchema('HOD assessment coverage', () =>
      this.prisma.subjects.findMany({
        // INV-TRUTH-004: qualify subjects before take:CAP.
        where: {
          tenant_id: d.tenantId,
          department_id: departmentId,
          // INV-CONTRACT-031: a relation filter bypasses the assessments proxy.
          assessments: {
            some: { tenant_id: d.tenantId, deleted_at: null, ...atSchool },
          },
        },
        select: { id: true, code: true },
        take: CAP,
      }),
    );
    if (!subs.length) return [];
    const subIds = subs.map((s) => s.id);
    const base = {
      tenant_id: d.tenantId,
      subject_id: { in: subIds },
      ...atSchool,
    };
    const [planned, completed, term] = await Promise.all([
      this.prisma.assessments.groupBy({
        by: ['subject_id'],
        where: base,
        _count: { _all: true },
      }),
      this.prisma.assessments.groupBy({
        by: ['subject_id'],
        where: { ...base, is_published: true },
        _count: { _all: true },
      }),
      this.prisma.terms.findFirst({
        where: { tenant_id: d.tenantId, is_current: true },
        select: { name: true },
      }),
    ]);
    const plannedBy = new Map(
      planned.map((p) => [p.subject_id, p._count._all]),
    );
    const completedBy = new Map(
      completed.map((c) => [c.subject_id, c._count._all]),
    );
    const termName = term?.name;
    return subs.map((s) => {
      const p = plannedBy.get(s.id) ?? 0;
      const c = completedBy.get(s.id) ?? 0;
      return {
        subject_code: s.code,
        planned_assessments: p,
        completed_assessments: c,
        coverage_percentage: p ? Math.round((c / p) * 10000) / 100 : 0,
        term_name: termName,
        terms: termName ? { name: termName } : undefined,
      };
    });
  }
}
