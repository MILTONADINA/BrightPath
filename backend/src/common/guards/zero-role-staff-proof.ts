/**
 * Feature 21 FR-009.a. A guard that narrows a learner or guardian by role label
 * must not read "no role" as staff. A person with no role passes only by
 * proving current staff membership from the grant store: at the school of every
 * learner the request names, or, when it names none, at a school of the tenant.
 * Backend Prisma bypasses RLS, so every query carries the tenant.
 */
import { isStaffMemberOfSchool } from '../../auth/role-grants/school-capability-holding.helper';
import { SCHOOL_ROLES } from '../../auth/role-grants/first-school-role.catalogue';
import type { PrismaService } from '../../prisma/prisma.service';
import { isImpersonatedRequest } from '../request-identity';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Role grant rows looked at when a request names no learner. */
const GRANT_SCAN = 100;

/**
 * EVERY distinct studentId the request carries: route params (:studentId or
 * :id), query string (?studentId / ?student_id, camel and snake because the
 * portal and dart-sdk wire both) and body. The caller must be authorised for
 * all of them, so the first source found is not enough.
 */
export function studentIdsOf(request: {
  params?: Record<string, string>;
  query?: Record<string, unknown>;
  body?: Record<string, unknown>;
}): string[] {
  const ids = new Set<string>();
  const add = (v: unknown) => {
    if (typeof v === 'string' && v.length > 0) ids.add(v);
  };
  add(request.params?.studentId);
  add(request.params?.id);
  add(request.query?.studentId);
  add(request.query?.student_id);
  add(request.body?.student_id);
  add(request.body?.studentId);
  return [...ids];
}

/**
 * The session is the whole request, so the impersonation marker is read here
 * and nowhere else: a support or impersonated session is never staff by its
 * subject's membership, and no grant is read for it.
 */
export async function zeroRoleStaffProof(
  prisma: PrismaService,
  request: Parameters<typeof isImpersonatedRequest>[0] & {
    user?: { tenant_id?: string };
  },
  studentIds: readonly string[],
  now = new Date(),
): Promise<boolean> {
  if (isImpersonatedRequest(request)) return false;
  const userId = request.user?.sub;
  const tenantId = request.user?.tenant_id;
  if (!tenantId || !userId) return false;
  const holds = (organizationId: string) =>
    isStaffMemberOfSchool(tenantId, organizationId, userId, now, prisma);
  if (studentIds.length === 0) {
    const grants = await prisma.access_grants.findMany({
      where: {
        tenant_id: tenantId,
        principal_id: userId,
        scope_kind: 'SCHOOL',
        role: { in: [...SCHOOL_ROLES] },
        status: 'ACTIVE',
        effective_from: { lte: now },
        OR: [{ effective_to: null }, { effective_to: { gt: now } }],
      },
      select: { organization_id: true },
      orderBy: { id: 'asc' },
      take: GRANT_SCAN,
    });
    for (const id of new Set(grants.map((grant) => grant.organization_id))) {
      // Revocation, profile and school liveness are the shared reader's answer.
      if (id && (await holds(id))) return true;
    }
    return false;
  }
  if (!studentIds.every((id) => UUID.test(id))) return false;
  const learners = await prisma.students.findMany({
    where: {
      id: { in: [...studentIds] },
      tenant_id: tenantId,
      deleted_at: null,
    },
    select: { organization_id: true },
    take: studentIds.length,
  });
  if (learners.length !== studentIds.length) return false;
  for (const id of new Set(learners.map((row) => row.organization_id))) {
    if (!(await holds(id))) return false;
  }
  return true;
}
