import { ForbiddenException } from '@nestjs/common';
import { JoinableDbClient } from '../common/joined-transaction.helper';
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
 * isHODOfDepartment check is client-side only. The canonical target relation is
 * the tenant-scoped subjects.department_id foreign key:
 *
 *   caller's headships  = active hod_assignments (tenant-local-day range)
 *                         ∪ departments.head_of_department_id == caller staff.id
 *                         ∪ trade_departments.hod_id == caller user id (TVET)
 *   subject's dept       = subjects.department_id
 *
 * Policy (enforce what is derivable, audit what is not):
 *  - tenant-wide privileged roles (admin/principal/owner/...) bypass;
 *  - an HOD with NO active headship anywhere is refused (a JWT role with no
 *    backing assignment is the role-cache-poisoning shape);
 *  - the subject's canonical department is outside the caller's -> refused;
 *  - subject missing/unmapped -> refused because an unknown relationship is
 *    not authority to mutate or transition academic records.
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
  prisma: JoinableDbClient,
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

/** Resolve the subject's canonical, tenant-scoped department relationship. */
async function resolveSubjectDeptIds(
  prisma: JoinableDbClient,
  tenantId: string,
  subjectId: string,
): Promise<string[]> {
  const subject = await prisma.subjects.findFirst({
    where: { id: subjectId, tenant_id: tenantId },
    select: { department_id: true },
  });
  return subject?.department_id ? [subject.department_id] : [];
}

/**
 * Core department-binding check against a subject. Returns without throwing for
 * tenant-wide-privileged / non-HOD callers (their route @Roles already gates).
 */
export async function assertHodOwnsSubject(
  prisma: JoinableDbClient,
  params: {
    userId: string;
    tenantId: string;
    subjectId: string | null;
    roles?: string[];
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
    throw new ForbiddenException(
      'This action requires a mapped subject department',
    );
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
  prisma: JoinableDbClient,
  params: {
    userId: string;
    tenantId: string;
    assessmentId: string;
    roles?: string[];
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
  });
}

/**
 * Assessment status transition bound to the canonical subject department. Every
 * ALLOWED decision is recorded (INV-SEC-010) before the caller writes, so an
 * approval or release leaves an audit row; a failed audit write fails the
 * decision rather than being swallowed.
 */
export async function assertHodAuthorityAudited(
  prisma: JoinableDbClient,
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
  await assertHodDepartmentAuthority(prisma, {
    userId,
    tenantId,
    assessmentId,
    roles,
  });
  await audit.record({
    tenantId,
    userId,
    action,
    resourceType: 'assessments',
    resourceId: assessmentId,
  });
}

/**
 * Subject-based binding for grade/assessment mutations that only have a subject
 * id (not an assessment id). The legacy audit metadata remains in the call
 * contract while callers migrate, but an unmapped relationship is now denied.
 */
export async function assertHodSubjectAuthorityAudited(
  prisma: JoinableDbClient,
  _audit: Pick<AuditService, 'record'>,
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
  const { userId, tenantId, subjectId, roles } = params;
  return assertHodOwnsSubject(prisma, {
    userId,
    tenantId,
    subjectId,
    roles,
  });
}
