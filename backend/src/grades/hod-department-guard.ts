import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import {
  isPrivilegedDeptRole,
  resolveCallerStaffId,
} from '../hod/hod-headship';

/**
 * Object-level authorization for the HOD assessment-verification workflow
 * (R75 finding — decided 2026-07-23): the @Roles(HOD) gate is tenant-wide, so
 * a Science HOD could verify/reject a History assessment via a direct API call
 * (the portal's isHODOfDepartment check is client-side only). There is NO
 * schema path assessments -> departments, so department authority is derived
 * from what DOES exist:
 *
 *   caller's headships  = active hod_assignments rows (tenant-local-day range)
 *                         UNION departments.head_of_department_id == caller's staff.id
 *   assessment's depts  = assessment.subject_id -> staff_subject_assignments
 *                         -> staff (not deleted) -> staff_departments (left_at NULL)
 *
 * Enforcement policy (enforce what is derivable, audit what is not):
 *  - blanket roles (admin/principal/...) bypass — unchanged controller contract;
 *  - an HOD with NO active headship at all is refused (a JWT role with no
 *    backing assignment is exactly the role-cache-poisoning shape);
 *  - subject maps to >=1 department and NONE is the caller's -> refused;
 *  - subject missing or unmapped (no staff assigned yet) -> ALLOWED, but the
 *    caller-supplied audit hook fires so cross-department verifies on unmapped
 *    subjects are visible instead of silent. Failing closed here would brick
 *    verification at schools that never populate staff_subject_assignments.
 */
export async function assertHodDepartmentAuthority(
  prisma: PrismaService,
  params: {
    userId: string;
    tenantId: string;
    assessmentId: string;
    roles?: string[];
    /** Fired (awaited, best-effort by the caller) when an unmapped-subject verify is allowed. */
    onUnmappedAllow?: (info: {
      assessmentId: string;
      subjectId: string | null;
      headshipDeptIds: string[];
    }) => Promise<void>;
  },
): Promise<void> {
  const { userId, tenantId, assessmentId, roles } = params;
  if (isPrivilegedDeptRole(roles)) return;
  if (!(roles ?? []).includes('hod')) return; // other roles: @Roles already gates

  // --- caller's active headship departments -------------------------------
  const today = await startOfTenantLocalDay(prisma, tenantId);
  const assignments = await prisma.hod_assignments.findMany({
    where: {
      tenant_id: tenantId,
      user_id: userId,
      start_date: { lte: today },
      OR: [{ end_date: null }, { end_date: { gte: today } }],
    },
    select: { department_id: true },
    take: 50, // a person heads a handful of departments at most
  });
  const headshipIds = new Set(assignments.map((a) => a.department_id));

  const staffId = await resolveCallerStaffId(prisma, userId, tenantId);
  if (staffId) {
    const headed = await prisma.departments.findMany({
      where: { tenant_id: tenantId, head_of_department_id: staffId },
      select: { id: true },
      take: 50,
    });
    for (const d of headed) headshipIds.add(d.id);
  }
  if (headshipIds.size === 0) {
    throw new ForbiddenException(
      'HOD verification requires an active department headship',
    );
  }

  // --- the assessment's department(s), derived through its subject --------
  const assessment = await prisma.assessments.findFirst({
    where: { id: assessmentId, tenant_id: tenantId },
    select: { subject_id: true },
  });
  const subjectId = assessment?.subject_id ?? null;

  let mappedDeptIds: string[] = [];
  if (subjectId) {
    const teacherRows = await prisma.staff_subject_assignments.findMany({
      where: {
        tenant_id: tenantId,
        subject_id: subjectId,
        staff: { deleted_at: null },
      },
      select: { staff_id: true },
      take: 500, // teachers of one subject in one tenant
    });
    const staffIds = [...new Set(teacherRows.map((t) => t.staff_id))];
    if (staffIds.length > 0) {
      const deptRows = await prisma.staff_departments.findMany({
        where: {
          tenant_id: tenantId,
          staff_id: { in: staffIds },
          left_at: null,
        },
        select: { department_id: true },
        take: 500,
      });
      mappedDeptIds = [...new Set(deptRows.map((d) => d.department_id))];
    }
  }

  if (mappedDeptIds.length === 0) {
    // Unmapped subject (or course-based assessment): allow + surface.
    await params.onUnmappedAllow?.({
      assessmentId,
      subjectId,
      headshipDeptIds: [...headshipIds],
    });
    return;
  }

  if (!mappedDeptIds.some((d) => headshipIds.has(d))) {
    throw new ForbiddenException(
      'Assessment belongs to a department outside your headship',
    );
  }
}

/**
 * Convenience wrapper for the workflow service: same guard, with the
 * unmapped-subject allow recorded to audit_logs (AuditService is @Global).
 */
export async function assertHodAuthorityAudited(
  prisma: PrismaService,
  audit: Pick<AuditService, 'record'>,
  params: {
    userId: string;
    tenantId: string;
    assessmentId: string;
    roles?: string[];
    /** Named transition, e.g. 'verify-hod' | 'reject' — becomes the audit action. */
    action: string;
  },
): Promise<void> {
  const { userId, tenantId, assessmentId, roles, action } = params;
  return assertHodDepartmentAuthority(prisma, {
    userId,
    tenantId,
    assessmentId,
    roles,
    onUnmappedAllow: async (info) => {
      await audit.record({
        tenantId,
        userId,
        action: `assessment.${action}.unmapped_department_allow`,
        resourceType: 'assessments',
        resourceId: assessmentId,
        changes: info as unknown as Record<string, unknown>,
      });
    },
  });
}
