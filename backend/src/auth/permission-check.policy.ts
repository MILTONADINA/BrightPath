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

import {
  expandRoleImplications,
  normalizeRole,
  type AppRole,
} from './app-roles';

/** Roles that are allowed everything (evaluated before any resource rule). */
export const PERMISSION_ADMIN_ROLES = [
  'platform_admin',
  'admin',
  'owner',
  'principal',
] as const;

const TEACHER_ROLES = ['teacher', 'hod'];
const TEACHER_ACTIONS = ['read', 'create', 'update'];
const TEACHER_RESOURCES = ['grades', 'attendance', 'assessments'];
const AI_DRAFT_ROLES = ['teacher', 'hod'];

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
 * Exact specialist grants mirrored from the production controller allowlists.
 * This endpoint is only a client preflight; the destination controller still
 * performs the authoritative object and organization check. Exact matching is
 * intentional so a neighbouring resource never inherits a grant.
 */
const SPECIALIST_GRANTS: Readonly<
  Partial<Record<AppRole, Readonly<Record<string, readonly string[]>>>>
> = {
  bursar: {
    payments: ['read', 'create', 'update'],
    payment_reminder: ['create'],
    email_receipts: ['create'],
  },
  finance: {
    invoices: ['read', 'create', 'update', 'delete'],
    payments: ['read', 'create', 'update'],
    fee_structures: ['read', 'create', 'update', 'delete'],
    payment_reminder: ['create'],
    email_receipts: ['create'],
  },
  parent: { payments: ['create'] },
  student: { payments: ['create'] },
  nurse: { clinic_visits: ['read', 'create', 'update'] },
  lab_technician: {
    lab_equipment: ['read', 'update'],
    lab_maintenance: ['read', 'create', 'update'],
  },
  technician: {
    lab_equipment: ['read', 'update'],
    lab_maintenance: ['read', 'create', 'update'],
  },
  deputy_academics: {
    grades: ['read', 'update'],
    report_cards: ['create'],
  },
  director_of_studies: {
    grades: ['read', 'update'],
    report_cards: ['create'],
  },
  // Organization admins are scoped to the organizations represented by their
  // role rows. The destination school routes still enforce that same scope;
  // this grant only keeps the portal's preflight aligned with those routes.
  org_admin: {
    school: ['read', 'create', 'update'],
  },
};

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

function effectiveRoles(roles: readonly string[]): AppRole[] {
  return expandRoleImplications(
    roles
      .map((role) => normalizeRole(role))
      .filter((role): role is AppRole => role !== null),
  );
}

/** True when any normalized/effective caller role is in `allowed`. */
function hasAnyRole(roles: readonly AppRole[], allowed: readonly string[]) {
  return roles.some((role) => allowed.includes(role));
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
  const effective = effectiveRoles(roles);
  if (hasAnyRole(effective, PERMISSION_ADMIN_ROLES)) return true;

  // entityType is sent as a separate field by the portal; fall back to the
  // action string for callers that fold the resource into the action.
  const resourceHint = `${request.action} ${request.entityType ?? ''}`;

  if (
    hasAnyRole(effective, AI_DRAFT_ROLES) &&
    request.action === 'create' &&
    request.entityType === 'ai_messages'
  ) {
    return true;
  }

  if (
    hasAnyRole(effective, TEACHER_ROLES) &&
    TEACHER_ACTIONS.some((a) => resourceHint.includes(a)) &&
    TEACHER_RESOURCES.some((r) => resourceHint.includes(r))
  ) {
    return true;
  }

  if (
    hasAnyRole(effective, HOSTEL_ROLES) &&
    HOSTEL_ACTIONS.some((a) => request.action.includes(a)) &&
    resourceHint.includes('boarding_allocation')
  ) {
    return true;
  }

  if (hasAnyRole(effective, LIBRARY_ROLES) && librarianMayAct(request)) {
    return true;
  }

  if (!request.entityType) return false;
  return effective.some((role) =>
    SPECIALIST_GRANTS[role]?.[request.entityType!]?.includes(request.action),
  );
}

/** True when the caller may evaluate a DIFFERENT user's permissions. */
export function callerMayEvaluateOthers(roles: readonly string[]): boolean {
  return hasAnyRole(effectiveRoles(roles), PERMISSION_ADMIN_ROLES);
}
