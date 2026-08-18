/**
 * Canonical decision function behind POST /auth/permissions/check.
 *
 * The portal calls it through `requirePermission()` as a CLIENT PREFLIGHT
 * before every guarded mutation (see apps/portal/src/lib/authorization/
 * checkPermissions.ts). A role missing here has its buttons throw
 * "Permission denied" locally and the request is never sent — so this policy
 * must stay in step with the @Roles() allowlists on the real controllers,
 * otherwise an assignable role is inert in the UI while the backend would
 * happily have served it.
 *
 * Extracted from AuthController so the policy is unit-testable without
 * booting Nest, and so the controller stays under its 150-line cap.
 */

/** Roles that are allowed everything (evaluated before any resource rule). */
const ADMIN_ROLES = [
  'platform_admin',
  'super_admin',
  'admin',
  'owner',
  'principal',
];

const TEACHER_ROLES = ['teacher', 'hod'];
const TEACHER_ACTIONS = ['read', 'create', 'update'];
const TEACHER_RESOURCES = ['grades', 'attendance', 'assessments'];

/**
 * Hostel-management roles: wardens/matrons run the boarding-allocation
 * workflow (allocate + approve/reject) from the Warden/Matron dashboard.
 * The online controllers grant them POST/PATCH /boarding/allocations, so the
 * client-side requirePermission('create'|'update','boarding_allocation') gate
 * must pass for them too.
 */
const HOSTEL_ROLES = ['warden', 'matron'];
const HOSTEL_ACTIONS = ['read', 'create', 'update'];

const LIBRARY_ROLES = ['librarian'];

/**
 * Resource-scoped librarian grants.
 *
 * Keys are the exact `entityType` the portal sends; values are the exact
 * actions the LIBRARY controllers already admit `UserRole.LIBRARIAN` for:
 *   library_books       -> POST /library/books, PATCH+DELETE /library/books/:id
 *   library_borrowings  -> POST /library/borrow, POST /library/return/:id
 *
 * Matching is EXACT (never substring, unlike the legacy teacher/hostel
 * "resourceHint.includes()" rules) so a neighbouring entity name such as
 * `library_books_import` can never inherit the grant, and an unknown
 * entityType fails closed.
 */
const LIBRARIAN_GRANTS: Readonly<Record<string, readonly string[]>> = {
  library_books: ['read', 'create', 'update', 'delete'],
  library_borrowings: ['read', 'create', 'update'],
};

export interface PermissionCheckRequest {
  action: string;
  entityType?: string;
}

/** True when any of the caller's raw role strings is in `allowed`. */
function hasAnyRole(roles: readonly string[], allowed: readonly string[]) {
  return roles.some((role) => allowed.includes(role || ''));
}

function librarianMayAct(request: PermissionCheckRequest): boolean {
  const { entityType, action } = request;
  if (!entityType) return false;
  const grants = LIBRARIAN_GRANTS[entityType];
  return !!grants && grants.includes(action);
}

/**
 * Evaluate a permission request against a set of raw (un-normalized) role
 * strings read from `user_roles`. Fails closed: anything not matched is denied.
 */
export function evaluatePermissionCheck(
  roles: readonly string[],
  request: PermissionCheckRequest,
): boolean {
  if (hasAnyRole(roles, ADMIN_ROLES)) return true;

  // entityType is sent as a separate field by the portal; fall back to the
  // action string for callers that fold the resource into the action.
  const resourceHint = `${request.action} ${request.entityType ?? ''}`;

  if (
    hasAnyRole(roles, TEACHER_ROLES) &&
    TEACHER_ACTIONS.some((a) => resourceHint.includes(a)) &&
    TEACHER_RESOURCES.some((r) => resourceHint.includes(r))
  ) {
    return true;
  }

  if (
    hasAnyRole(roles, HOSTEL_ROLES) &&
    HOSTEL_ACTIONS.some((a) => request.action.includes(a)) &&
    resourceHint.includes('boarding_allocation')
  ) {
    return true;
  }

  if (hasAnyRole(roles, LIBRARY_ROLES) && librarianMayAct(request)) {
    return true;
  }

  return false;
}

/** True when the caller may evaluate a DIFFERENT user's permissions. */
export function callerMayEvaluateOthers(roles: readonly string[]): boolean {
  return hasAnyRole(roles, ADMIN_ROLES);
}
