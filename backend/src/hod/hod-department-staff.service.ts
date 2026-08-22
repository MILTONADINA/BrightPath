import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import {
  HOD_ANALYTICS_CAP as CAP,
  resolveHeadedDepartment,
} from './hod-analytics.helper';
import { departmentStaffWhere } from './hod-department-match.helper';
import type {
  DepartmentStaffAssignment,
  DelegationStaffOption,
  DepartmentStaffMember,
} from './hod-analytics.types';

/**
 * HOD department-staff reads: staff-to-course assignments, delegate candidates,
 * and richer staff profile cards. Every query is tenant-scoped from the caller's
 * profile; a plain HOD is object-level confined to a department they head.
 * Split from HodAnalyticsService to keep both files under the 200-line cap.
 */
@Injectable()
export class HodDepartmentStaffService {
  constructor(private readonly prisma: PrismaService) {}

  async assignments(
    userId: string,
    departmentId: string,
    roles?: string[],
  ): Promise<DepartmentStaffAssignment[]> {
    const d = await resolveHeadedDepartment(
      this.prisma,
      userId,
      departmentId,
      roles,
    );
    if (!d) return [];
    const rows = await this.prisma.staff.findMany({
      // staff.department holds the department UUID (API create path) OR its name
      // (legacy importer) — match both, see hod-department-match.helper.
      where: departmentStaffWhere(d.tenantId, departmentId, d.name),
      select: {
        id: true,
        profiles: { select: { full_name: true, email: true } },
      },
      orderBy: { created_at: 'asc' },
      take: CAP,
    });
    const assignments = await this.completeAssignments(
      d.tenantId,
      rows.map(({ id }) => id),
    );
    const coursesByStaff = new Map<string, Set<string>>();
    for (const assignment of assignments) {
      const courses = coursesByStaff.get(assignment.staff_id) ?? new Set();
      courses.add(assignment.subjects.name);
      coursesByStaff.set(assignment.staff_id, courses);
    }
    return rows.map((s) => ({
      id: s.id,
      name: s.profiles?.full_name ?? '',
      email: s.profiles?.email ?? '',
      courses: [...(coursesByStaff.get(s.id) ?? [])],
    }));
  }

  private async completeAssignments(tenantId: string, staffIds: string[]) {
    if (staffIds.length === 0) return [];
    const assignments: Array<{
      id: string;
      staff_id: string;
      created_at: Date | null;
      subjects: { name: string };
    }> = [];
    let materializedRows = 0;
    let cursor: CreatedAtCursor | null = null;
    for (;;) {
      // INV-TRUTH-004: the old nested take ran before course-name de-duplication,
      // so duplicate assignments consumed the cap and hid later subjects. Exhaust
      // stable pages for the final staff set before treating its Set as complete.
      const page = toCursorPage(
        await this.prisma.staff_subject_assignments.findMany({
          ...createdAtCursorArgs(cursor),
          where: { tenant_id: tenantId, staff_id: { in: staffIds } },
          select: {
            id: true,
            staff_id: true,
            created_at: true,
            subjects: { select: { name: true } },
          },
          orderBy: { id: 'asc' },
          take: CAP + 1,
        }),
        CAP,
        0,
      );
      const incomingRows = materializedPageWeight(page.data, () => 1);
      assertMaterializationWithinLimit(
        materializedRows,
        incomingRows,
        'HOD staff-subject assignments',
      );
      materializedRows += incomingRows;
      assignments.push(...page.data);
      if (!page.meta.nextCursor) return assignments;
      cursor = decodeCreatedAtCursor(page.meta.nextCursor);
    }
  }

  async delegationOptions(
    userId: string,
    departmentId: string,
    roles?: string[],
  ): Promise<DelegationStaffOption[]> {
    const d = await resolveHeadedDepartment(
      this.prisma,
      userId,
      departmentId,
      roles,
    );
    if (!d) return [];
    const rows = await this.prisma.staff.findMany({
      where: departmentStaffWhere(d.tenantId, departmentId, d.name),
      select: {
        user_id: true,
        profiles: { select: { full_name: true, email: true } },
      },
      orderBy: { created_at: 'asc' },
      take: CAP,
    });
    return rows.map((s) => ({
      user_id: s.user_id,
      profiles: {
        full_name: s.profiles?.full_name ?? '',
        email: s.profiles?.email ?? '',
      },
    }));
  }

  async members(
    userId: string,
    departmentId: string,
    roles?: string[],
  ): Promise<DepartmentStaffMember[]> {
    const d = await resolveHeadedDepartment(
      this.prisma,
      userId,
      departmentId,
      roles,
    );
    if (!d) return [];
    const rows = await this.prisma.staff.findMany({
      where: departmentStaffWhere(d.tenantId, departmentId, d.name),
      select: {
        id: true,
        staff_number: true,
        hire_date: true,
        user_id: true,
        profiles: {
          select: {
            id: true,
            full_name: true,
            email: true,
            phone: true,
            avatar_url: true,
          },
        },
      },
      orderBy: { created_at: 'asc' },
      take: CAP,
    });
    return rows.map((s) => ({
      // No per-department primary flag exists; staff.department is the single
      // department of record, so membership is inherently primary.
      is_primary: true,
      staff: {
        id: s.id,
        employee_number: s.staff_number ?? undefined,
        hire_date: s.hire_date ? s.hire_date.toISOString() : undefined,
        profile: {
          id: s.profiles?.id ?? s.user_id,
          full_name: s.profiles?.full_name ?? '',
          email: s.profiles?.email ?? undefined,
          phone: s.profiles?.phone ?? undefined,
          avatar_url: s.profiles?.avatar_url ?? undefined,
        },
      },
    }));
  }
}
