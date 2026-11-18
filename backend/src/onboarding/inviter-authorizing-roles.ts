import { APP_ROLES } from '../auth/app-roles';

/**
 * SEC-F5 / INV-TENANCY-002 — the role rows allowed to donate grant authority.
 *
 * `assertInviterCanGrant` / `resolveInviterRoles` filter the inviter's rows by
 * one of these sets BEFORE collapsing school scope, so an unrelated
 * PARENT/TEACHER/STUDENT row in school B never authorizes a grant in school B
 * for an actor admitted to the route by an ADMIN row in school A (ADR-006 one
 * school per leaf). Route call sites pass their own @Roles set; these named
 * sets exist for paths with more than one entry route.
 */

/** POST /guardians/import-link and POST /students/import-row. */
export const SCHOOL_IMPORT_AUTHORIZING_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
] as const;

/**
 * SEC-F5-REV: one set per staff-creation route, exactly that route's @Roles.
 * A shared ADMIN+OWNER set let an OWNER row donate ceiling/scope on POST
 * /staff (@Roles ADMIN) and an ADMIN row on invite-principal (@Roles OWNER).
 */
/** POST /staff (@Roles ADMIN). */
export const STAFF_CREATE_AUTHORIZING_ROLES = [APP_ROLES.ADMIN] as const;

/** POST /owner/schools/:id/invite-principal (@Roles OWNER). */
export const PRINCIPAL_INVITE_AUTHORIZING_ROLES = [APP_ROLES.OWNER] as const;

/** POST /bulk-import (@Roles ADMIN). */
export const BULK_IMPORT_AUTHORIZING_ROLES = [APP_ROLES.ADMIN] as const;

/** POST /onboarding/invitations (@Roles OWNER, PLATFORM_ADMIN). */
export const ONBOARDING_INVITATION_AUTHORIZING_ROLES = [
  APP_ROLES.OWNER,
  APP_ROLES.PLATFORM_ADMIN,
] as const;

/** POST /invitations/:id/revoke and /reissue. */
export const INVITATION_REVOKE_AUTHORIZING_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.OWNER,
  APP_ROLES.PLATFORM_ADMIN,
] as const;

/**
 * /roles/contexts list and mutations (@Roles ADMIN on every handler) —
 * SEC-F5-REV: exactly the route set. RolesGuard admits only ADMIN rows
 * (OWNER/PLATFORM_ADMIN imply nothing), so no other row may donate scope or
 * ceiling here.
 */
export const ROLE_CONTEXT_MUTATION_AUTHORIZING_ROLES = [
  APP_ROLES.ADMIN,
] as const;

/** /misc staff import routes (IMPORT_ROLES on MiscStaffImportController). */
export const MISC_STAFF_IMPORT_AUTHORIZING_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.REGISTRAR,
  APP_ROLES.DIRECTOR_OF_STUDIES,
] as const;

/**
 * Roles holding the account-provisioning capability anywhere (mirrors
 * ACCOUNT_PROVISIONING_ROLES in supabase/functions/_shared/invitation-roles.ts).
 * Used where authority is re-checked outside the issuing route: invitation
 * acceptance, where the invitation may have been issued by either surface.
 */
export const ACCOUNT_PROVISIONING_ROLES = [
  APP_ROLES.PLATFORM_ADMIN,
  APP_ROLES.OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.DEPUTY_ACADEMICS,
  APP_ROLES.DIRECTOR_OF_STUDIES,
  APP_ROLES.VICE_CHANCELLOR,
  APP_ROLES.DEPUTY_VICE_CHANCELLOR,
  APP_ROLES.REGISTRAR,
  APP_ROLES.TVET_PRINCIPAL,
  APP_ROLES.TVET_DEPUTY,
  APP_ROLES.TVET_REGISTRAR,
  APP_ROLES.DEAN,
  APP_ROLES.ASSOCIATE_DEAN,
  APP_ROLES.DEPARTMENT_CHAIR,
  APP_ROLES.PROGRAM_COORDINATOR,
  APP_ROLES.HOD,
  APP_ROLES.HOD_TVET,
  APP_ROLES.ADMIN,
  APP_ROLES.BURSAR,
  APP_ROLES.FINANCE,
  APP_ROLES.EXAM_OFFICER,
] as const;
