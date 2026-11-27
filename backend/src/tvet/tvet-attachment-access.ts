import { UserRole } from '../auth/roles.decorator';

/**
 * INV-AUTHZ-002 — every assignable role MUST be reachable.
 *
 * `attachment_coordinator` is assignable today: it is a staff role
 * (`getStaffRoles()` — NON_STAFF_ROLES excludes only vendor/platform/owner/
 * org-admin/parent/student), `create-staff.dto.ts` accepts it via
 * `@IsIn(getStaffRoles())` as a requested label (hiring itself writes no
 * `user_roles` row since FR-013; a role assignment does); ROLE_HIERARCHY
 * level 34 also clears a PRINCIPAL's ceiling on the invitation path. It appeared in NO `@Roles(...)` anywhere in
 * the API, so the portal routed the holder to /tvet/liaison/dashboard
 * (advertising manage_placements / track_attachments / create_placement) where
 * every industry-attachment call answered 403 "Insufficient permissions" —
 * RolesGuard matches roles exactly and ROLE_IMPLICATIONS never widens it.
 *
 * The grant is the placement desk itself, not the evaluation authority: the
 * coordinator opens, lists, edits and starts placements; approving a placement
 * and recording the completion/assessment score stay with ADMIN/PRINCIPAL.
 */

/** Open and read the placement desk. */
export const ATTACHMENT_DESK_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.ATTACHMENT_COORDINATOR,
] as const;

/** Dashboard reads add TVET leaders without granting placement creation. */
export const ATTACHMENT_READ_ROLES = [
  ...ATTACHMENT_DESK_ROLES,
  UserRole.TVET_PRINCIPAL,
  UserRole.TVET_DEPUTY,
  UserRole.TVET_REGISTRAR,
] as const;

/** Edit a placement and track its progress (manage_placements). */
export const ATTACHMENT_MANAGE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.ATTACHMENT_COORDINATOR,
] as const;

/** Approve a placement / sign off its completion score. */
export const ATTACHMENT_APPROVAL_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
] as const;

/** Award the supervisor + assessor marks on a finished attachment. */
export const ATTACHMENT_GRADING_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
] as const;
