import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { DepartmentLeafScope } from './department-scope.helper';

export async function getDepartmentStats(
  prisma: PrismaService,
  departmentId: string,
  scope: DepartmentLeafScope,
) {
  const { tenantId } = scope;
  // Subjects carry no school, so each school-bearing row is predicated itself.
  const atSchool = { organization_id: { in: [...scope.organizationIds] } };
  // Grades and assessments are still written with no school; counted until
  // their writers set it.
  const atSchoolOrUnset = {
    OR: [atSchool, { organization_id: null }],
  };
  // HOD-facing "courses" are the department-linked subjects used by
  // HodAnalyticsService. The standalone tertiary `courses` table has no
  // department FK and must never be substituted into this school-department
  // metric.
  const gradeScope: Prisma.gradesWhereInput = {
    tenant_id: tenantId,
    ...atSchoolOrUnset,
    deleted_at: null,
    marks_obtained: { gte: 0 },
    max_marks: { gt: 0 },
    subjects: {
      is: { tenant_id: tenantId, department_id: departmentId },
    },
  };

  const [
    staffCount,
    legacyStaffCount,
    hodCount,
    delegationCount,
    coursesCount,
    activeAssessments,
    pendingGrades,
    totalGrades,
    passingGrades,
  ] = await Promise.all([
    prisma.staff_departments.count({
      where: {
        department_id: departmentId,
        tenant_id: tenantId,
        left_at: null,
        staff: { is: atSchool },
      },
    }),
    prisma.staff.count({
      where: {
        department: departmentId,
        tenant_id: tenantId,
        deleted_at: null,
        ...atSchool,
      },
    }),
    prisma.hod_assignments.count({
      where: { department_id: departmentId, tenant_id: tenantId },
    }),
    prisma.department_delegations.count({
      where: {
        department_id: departmentId,
        tenant_id: tenantId,
        is_active: true,
        OR: [{ end_date: null }, { end_date: { gt: new Date() } }],
      },
    }),
    prisma.subjects.count({
      where: {
        tenant_id: tenantId,
        department_id: departmentId,
        is_active: true,
      },
    }),
    prisma.assessments.count({
      where: {
        tenant_id: tenantId,
        ...atSchoolOrUnset,
        is_published: true,
        subjects: {
          is: { tenant_id: tenantId, department_id: departmentId },
        },
      },
    }),
    prisma.grades.count({
      where: {
        tenant_id: tenantId,
        ...atSchoolOrUnset,
        deleted_at: null,
        verified_at: null,
        subjects: {
          is: { tenant_id: tenantId, department_id: departmentId },
        },
      },
    }),
    prisma.grades.count({ where: gradeScope }),
    prisma.grades.count({
      where: { ...gradeScope, percentage: { gte: 50 } },
    }),
  ]);

  const passRate =
    totalGrades > 0 ? Math.round((passingGrades / totalGrades) * 1000) / 10 : 0;

  return {
    staffCount: staffCount + legacyStaffCount,
    hodCount,
    delegationCount,
    coursesCount,
    activeAssessments,
    pendingGrades,
    passRate,
  };
}
