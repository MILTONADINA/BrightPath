import {
  ownerContext,
  type AttachmentOwnershipContext,
} from './tvet-attachments.helpers';

/**
 * The two role sets RolesGuard attaches to the request: `userRoles` is
 * everything the caller is assigned in this tenant, `authorizedRoles` is only
 * the subset that satisfied THIS route's @Roles. Declared structurally (rather
 * than as `Request & ...`) so controllers can pass a plain express `Request` —
 * `authorizedRoles` has no global Express augmentation.
 */
export interface RoleAwareRequest {
  user?: { sub?: string; tenant_id?: string };
  userRoles?: string[];
  authorizedRoles?: string[];
  authorizedRoleRows?: Array<{
    role: string;
    organization_id?: string | null;
  }>;
}

/**
 * Build the logbook self-ownership context from the roles that actually
 * authorized the route, not from everything the caller happens to hold.
 *
 * The logbook write routes are @Roles(ADMIN, TEACHER, STUDENT), and the
 * downstream check (`isStudentOnlyCaller`) treats a caller as a student only
 * when EVERY role in the set sits at the end-user tier. Feed it the full
 * assigned set and any unrelated staff-tier role a trainee also carries —
 * librarian, technician, driver — makes them read as staff, which skips the
 * self-check and lets them write logbook entries onto a classmate's
 * attachment. Keying off `authorizedRoles` ties the decision to the capacity
 * the route admitted the caller in: admitted as STUDENT means student-scoped,
 * admitted as ADMIN or TEACHER means full access.
 *
 * The fallback to `userRoles` covers the case where RolesGuard never ran (no
 * `authorizedRoles` on the request at all); it keeps the prior behaviour there
 * instead of silently opening or closing access.
 */
export function routeOwnerContext(
  req: RoleAwareRequest,
): AttachmentOwnershipContext {
  return ownerContext({
    user: req.user,
    userRoles: req.authorizedRoles ?? req.userRoles,
    authorizedRoleRows: req.authorizedRoleRows,
  });
}

/**
 * Preserve legacy string callers while production routes carry full scope.
 * The logbook read/approve paths only need the tenant and organization scope,
 * so a bare tenant string yields exactly that — no fabricated actor identity.
 */
export function normalizeLogbookOwner(
  owner: AttachmentOwnershipContext | string,
): Pick<AttachmentOwnershipContext, 'tenantId' | 'organizationScope'> {
  return typeof owner === 'string' ? { tenantId: owner } : owner;
}
