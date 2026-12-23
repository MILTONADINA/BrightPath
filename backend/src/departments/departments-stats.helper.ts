import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { DepartmentLeafScope } from './department-scope.helper';
import {
  assessmentAtSchools,
  gradeAtSchools,
} from '../hod/grade-row-school.helper';

export async function getDepartmentStats(
  prisma: PrismaService,
  departmentId: string,
  scope: DepartmentLeafScope,
) {
  const { tenantId } = scope;
  // Subjects carry no school, so each school-bearing row is predicated itself.
  const atSchool = { organization_id: { in: [...scope.organizationIds] } };
  // A mark with no school of its own counts by the school of its class.
  const marks = gradeAtSchools(scope.organizationIds);
  const tests = assessmentAtSchools(scope.organizationIds);
  const gradeScope: Prisma.gradesWhereInput = {
    tenant_id: tenantId,
    ...marks,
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
        ...tests,
        is_published: true,
        subjects: {
          is: { tenant_id: tenantId, department_id: departmentId },
        },
      },
    }),
    prisma.grades.count({
      where: {
        tenant_id: tenantId,
        ...marks,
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
