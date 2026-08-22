import { ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import {
  isPrivilegedDeptRole,
  resolveCallerStaffId,
} from '../hod/hod-headship';

/**
 * Object-level authorization for HOD academic-data actions (R75/R76, extended
 * R76-b): the @Roles(HOD) gate is tenant-wide, so a Science HOD could act on
 * History academic data (verify/release, AND — the R76 finding — directly edit
 * grades/assessments, mark attendance) via a direct API call. The portal's
 * isHODOfDepartment check is client-side only. There is NO schema path
 * subject -> department, so department authority is derived from what EXISTS:
 *
 *   caller's headships  = active hod_assignments (tenant-local-day range)
 *                         ∪ departments.head_of_department_id == caller staff.id
 *                         ∪ trade_departments.hod_id == caller user id (TVET)
 *   subject's depts      = subject_id -> staff_subject_assignments
 *                          -> staff (not deleted) -> staff_departments (left_at NULL)
 *
 * Policy (enforce what is derivable, audit what is not):
 *  - tenant-wide privileged roles (admin/principal/owner/...) bypass;
 *  - an HOD with NO active headship anywhere is refused (a JWT role with no
 *    backing assignment is the role-cache-poisoning shape);
 *  - subject maps to >=1 department and NONE is the caller's -> refused;
 *  - subject missing/unmapped -> ALLOWED, but the caller's audit hook fires so
 *    cross-department action on unmapped subjects is visible. Failing closed
 *    would brick schools that never populate staff_subject_assignments.
 */

const HOD_DEPT_ROLES = ['hod', 'hod_tvet'];
const TEACHING_ROLES = ['teacher'];
const AUTHZ_SCAN_PAGE_SIZE = 250;

/** INV-TRUTH-004: authorization unions must exhaust every stable id page. */
async function completeIdScan<
  Row extends { id: string; created_at: Date | string | null },
>(
  load: (
    cursorArgs: ReturnType<typeof createdAtCursorArgs>,
    take: number,
  ) => Promise<Row[]>,
): Promise<Row[]> {
  const rows: Row[] = [];
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page = toCursorPage(
      await load(createdAtCursorArgs(cursor), AUTHZ_SCAN_PAGE_SIZE + 1),
      AUTHZ_SCAN_PAGE_SIZE,
      0,
    );
    assertMaterializationWithinLimit(
      rows.length,
      page.data.length,
      'HOD authorization scope',
    );
    rows.push(...page.data);
    if (!page.meta.nextCursor) return rows;
    cursor = decodeCreatedAtCursor(page.meta.nextCursor);
  }
}

export function hasHodDepartmentRole(roles?: string[]): boolean {
  return (roles ?? []).some((r) => HOD_DEPT_ROLES.includes(r));
}

/**
 * True when the caller must be DEPARTMENT-bound: carries an HOD role but none of
 * the tenant-wide privileged roles. Ownership services use this to route only
 * HOD-only callers through the dept check while keeping admin/principal/... and
 * plain teachers on their existing paths.
 */
export function isHodDeptBound(roles?: string[]): boolean {
  if (isPrivilegedDeptRole(roles)) return false;
  // Relationship guards that branch on this predicate must evaluate the union
  // of applicable capabilities. A teacher who is also an HOD keeps the teacher
  // assignment path; HOD-only callers remain department-bound.
  if ((roles ?? []).some((r) => TEACHING_ROLES.includes(r))) return false;
  return hasHodDepartmentRole(roles);
}

/** HOD-only workflow routes still enforce headship even for multi-role users. */
function mustEnforceHodAuthority(roles?: string[]): boolean {
  return !isPrivilegedDeptRole(roles) && hasHodDepartmentRole(roles);
}

/** Union of every department the caller currently heads. */
async function resolveHeadshipDeptIds(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<Set<string>> {
  const today = await startOfTenantLocalDay(prisma, tenantId);
  const assignments = await completeIdScan((cursorArgs, take) =>
    prisma.hod_assignments.findMany({
      ...cursorArgs,
      where: {
        tenant_id: tenantId,
        user_id: userId,
        start_date: { lte: today },
        OR: [{ end_date: null }, { end_date: { gte: today } }],
      },
      select: { id: true, department_id: true, created_at: true },
      orderBy: { id: 'asc' },
      take,
    }),
  );
  const ids = new Set(assignments.map((a) => a.department_id));

  const staffId = await resolveCallerStaffId(prisma, userId, tenantId);
  if (staffId) {
    const headed = await completeIdScan((cursorArgs, take) =>
      prisma.departments.findMany({
        ...cursorArgs,
        where: {
          tenant_id: tenantId,
          head_of_department_id: staffId,
        },
        select: { id: true, created_at: true },
        orderBy: { id: 'asc' },
        take,
      }),
    );
    for (const d of headed) ids.add(d.id);
  }
  // TVET: trade_departments.hod_id references the USER id directly.
  const tradeHeaded = await completeIdScan((cursorArgs, take) =>
    prisma.trade_departments.findMany({
      ...cursorArgs,
      where: {
        tenant_id: tenantId,
        hod_id: userId,
        is_active: true,
      },
      select: { id: true, created_at: true },
      orderBy: { id: 'asc' },
      take,
    }),
  );
  for (const t of tradeHeaded) ids.add(t.id);
  return ids;
}

/** Departments a subject belongs to, via its assigned (non-deleted) teachers. */
async function resolveSubjectDeptIds(
  prisma: PrismaService,
  tenantId: string,
  subjectId: string,
): Promise<string[]> {
  const teacherRows = await completeIdScan((cursorArgs, take) =>
    prisma.staff_subject_assignments.findMany({
      ...cursorArgs,
      where: {
        tenant_id: tenantId,
        subject_id: subjectId,
        staff: { deleted_at: null },
      },
      select: { id: true, staff_id: true, created_at: true },
      orderBy: { id: 'asc' },
      take,
    }),
  );
  const staffIds = [...new Set(teacherRows.map((t) => t.staff_id))];
  if (staffIds.length === 0) return [];
  const deptRows = await completeIdScan((cursorArgs, take) =>
    prisma.staff_departments.findMany({
      ...cursorArgs,
      where: {
        tenant_id: tenantId,
        staff_id: { in: staffIds },
        left_at: null,
      },
      select: { id: true, department_id: true, created_at: true },
      orderBy: { id: 'asc' },
      take,
    }),
  );
  return [...new Set(deptRows.map((d) => d.department_id))];
}

/**
 * Core department-binding check against a subject. Returns without throwing for
 * tenant-wide-privileged / non-HOD callers (their route @Roles already gates).
 */
export async function assertHodOwnsSubject(
  prisma: PrismaService,
  params: {
    userId: string;
    tenantId: string;
    subjectId: string | null;
    roles?: string[];
    onUnmappedAllow?: (info: {
      subjectId: string | null;
      headshipDeptIds: string[];
    }) => Promise<void>;
  },
): Promise<void> {
  const { userId, tenantId, subjectId, roles } = params;
  if (!mustEnforceHodAuthority(roles)) return;

  const headshipIds = await resolveHeadshipDeptIds(prisma, tenantId, userId);
  if (headshipIds.size === 0) {
    throw new ForbiddenException(
      'This action requires an active department headship',
    );
  }

  const mappedDeptIds = subjectId
    ? await resolveSubjectDeptIds(prisma, tenantId, subjectId)
    : [];

  if (mappedDeptIds.length === 0) {
    await params.onUnmappedAllow?.({
      subjectId,
      headshipDeptIds: [...headshipIds],
    });
    return;
  }
  if (!mappedDeptIds.some((d) => headshipIds.has(d))) {
    throw new ForbiddenException(
      'This record belongs to a department outside your headship',
    );
  }
}

/**
 * Assessment-based wrapper (verify/release transitions): resolve the
 * assessment's subject, then apply the subject-based binding. Public API
 * unchanged from R75/R76.
 */
export async function assertHodDepartmentAuthority(
  prisma: PrismaService,
  params: {
    userId: string;
    tenantId: string;
    assessmentId: string;
    roles?: string[];
    onUnmappedAllow?: (info: {
      assessmentId: string;
      subjectId: string | null;
      headshipDeptIds: string[];
    }) => Promise<void>;
  },
): Promise<void> {
  const { userId, tenantId, assessmentId, roles } = params;
  if (!mustEnforceHodAuthority(roles)) return;
  const assessment = await prisma.assessments.findFirst({
    where: { id: assessmentId, tenant_id: tenantId },
    select: { subject_id: true },
  });
  return assertHodOwnsSubject(prisma, {
    userId,
    tenantId,
    subjectId: assessment?.subject_id ?? null,
    roles,
    onUnmappedAllow: params.onUnmappedAllow
      ? (info) => params.onUnmappedAllow!({ assessmentId, ...info })
      : undefined,
  });
}

/**
 * Swallow-and-log audit writer for the unmapped-allow surface (record throws).
 * `actionNoun` is the stable singular resource in the action string (e.g.
 * `assessment`), decoupled from `resourceType` (the table name).
 */
function auditUnmappedAllow(
  audit: Pick<AuditService, 'record'>,
  tenantId: string,
  userId: string,
  resourceType: string,
  resourceId: string,
  actionNoun: string,
  action: string,
) {
  return async (info: Record<string, unknown>) => {
    try {
      await audit.record({
        tenantId,
        userId,
        action: `${actionNoun}.${action}.unmapped_department_allow`,
        resourceType,
        resourceId,
        changes: info,
      });
    } catch (e) {
      new Logger('HodDepartmentGuard').error(
        `unmapped-allow audit write failed: ${(e as Error)?.message ?? e}`,
      );
    }
  };
}

/** Assessment status transition with the unmapped-allow recorded to audit_logs. */
export async function assertHodAuthorityAudited(
  prisma: PrismaService,
  audit: Pick<AuditService, 'record'>,
  params: {
    userId: string;
    tenantId: string;
    assessmentId: string;
    roles?: string[];
    action: string;
  },
): Promise<void> {
  const { userId, tenantId, assessmentId, roles, action } = params;
  return assertHodDepartmentAuthority(prisma, {
    userId,
    tenantId,
    assessmentId,
    roles,
    onUnmappedAllow: auditUnmappedAllow(
      audit,
      tenantId,
      userId,
      'assessments',
      assessmentId,
      'assessment',
      action,
    ),
  });
}

/**
 * Subject-based binding with the unmapped-allow recorded to audit_logs — for
 * grade/assessment mutations that only have a subject id (not an assessment id).
 * `actionNoun` defaults to the singular of resourceType when omitted.
 */
export async function assertHodSubjectAuthorityAudited(
  prisma: PrismaService,
  audit: Pick<AuditService, 'record'>,
  params: {
    userId: string;
    tenantId: string;
    subjectId: string | null;
    roles?: string[];
    action: string;
    resourceType: string;
    resourceId: string;
    actionNoun: string;
  },
): Promise<void> {
  const {
    userId,
    tenantId,
    subjectId,
    roles,
    action,
    resourceType,
    resourceId,
    actionNoun,
  } = params;
  return assertHodOwnsSubject(prisma, {
    userId,
    tenantId,
    subjectId,
    roles,
    onUnmappedAllow: auditUnmappedAllow(
      audit,
      tenantId,
      userId,
      resourceType,
      resourceId,
      actionNoun,
      action,
    ),
  });
}
