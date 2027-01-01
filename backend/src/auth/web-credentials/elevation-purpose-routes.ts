import type { ElevationPurpose } from './session-elevation.policy';

/**
 * Feature 42 FR-009 / US-42.4: route-to-purpose map for purpose-bound
 * elevation, keyed by controller class name and handler name (the values Nest
 * exposes as `context.getClass().name` / `context.getHandler().name`). Class
 * names are used instead of class references so the map can be imported by
 * the guards that those controllers themselves import (no import cycle).
 *
 * On the BFF_SESSION credential channel every mapped route needs a live,
 * unexpired `session_elevations` grant for exactly this purpose, bound to the
 * exact session, generation, principal, tenant and current factor. A route
 * guarded by RecentReauthGuard but absent from this map is DENIED on the BFF
 * channel (deny by default): adding a step-up route means adding it here.
 *
 * OPEN QUESTION (FR-009, s42): the spec names the TENANT_LIFECYCLE purpose but
 * not the exact operations. create, delete and PATCH (which carries the
 * status change) of a tenant are mapped; whether a non-status PATCH field
 * should need elevation is undecided, so the whole PATCH is gated (stricter).
 */
export const ELEVATION_PURPOSE_ROUTES: Readonly<
  Record<string, Readonly<Record<string, ElevationPurpose>>>
> = Object.freeze({
  SchoolCreateController: Object.freeze({
    create: 'TENANT_LIFECYCLE',
  }),
  SchoolGroupController: Object.freeze({
    createGroup: 'TENANT_LIFECYCLE',
  }),
  SchoolRenameController: Object.freeze({ rename: 'TENANT_LIFECYCLE' }),
  SchoolMoveController: Object.freeze({
    topology: 'TENANT_LIFECYCLE',
    move: 'TENANT_LIFECYCLE',
  }),
  SchoolArchiveController: Object.freeze({ archive: 'TENANT_LIFECYCLE' }),
  StaffTransferController: Object.freeze({
    candidates: 'TENANT_LIFECYCLE',
    transfer: 'TENANT_LIFECYCLE',
  }),
  SchoolInstitutionTypeController: Object.freeze({
    list: 'TENANT_LIFECYCLE',
    pick: 'TENANT_LIFECYCLE',
  }),
  WebhookRetentionController: Object.freeze({
    list: 'PLATFORM_TENANT_LIFECYCLE',
    draft: 'PLATFORM_TENANT_LIFECYCLE',
    publish: 'PLATFORM_TENANT_LIFECYCLE',
    withdraw: 'PLATFORM_TENANT_LIFECYCLE',
  }),
  JobRetentionController: Object.freeze({
    list: 'PLATFORM_TENANT_LIFECYCLE',
    draft: 'PLATFORM_TENANT_LIFECYCLE',
    publish: 'PLATFORM_TENANT_LIFECYCLE',
    withdraw: 'PLATFORM_TENANT_LIFECYCLE',
  }),
  PlatformDutyRulesController: Object.freeze({
    draft: 'PLATFORM_ROLE_GRANT',
    approve: 'PLATFORM_ROLE_GRANT',
    publish: 'PLATFORM_ROLE_GRANT',
  }),
  // Feature 82 FR-015: a school's own duty rules, by people of that school.
  SchoolDutyRulesController: Object.freeze({
    draft: 'SCHOOL_DUTY',
    approve: 'SCHOOL_DUTY',
    publish: 'SCHOOL_DUTY',
  }),
  RoleGrantsController: Object.freeze({
    issue: 'ROLE_GRANT',
    revoke: 'ROLE_GRANT',
    // Platform-control-plane grants are issued by a tenant-less operator, so
    // they need the platform-scope purpose (INV-AUTHZ-044), never ROLE_GRANT.
    issuePlatform: 'PLATFORM_ROLE_GRANT',
    revokePlatform: 'PLATFORM_ROLE_GRANT',
  }),
  // Feature 17 CAP-EXIT: scheduling an exit ends access at its instant.
  EmploymentRelationshipsBoundaryController: Object.freeze({
    scheduleExit: 'ROLE_GRANT',
    // Cancelling gives that access back, so it needs the same step-up.
    cancelExit: 'ROLE_GRANT',
  }),
  EmploymentLinkageProposalController: Object.freeze({
    confirm: 'ROLE_GRANT',
  }),
  // Feature 30 FR-039: naming or withdrawing a school's approver gives or
  // removes approval authority, as a grant does.
  ApproverNominationsController: Object.freeze({
    name: 'ROLE_GRANT',
    withdraw: 'ROLE_GRANT',
  }),
  // Feature 30 FR-086: granting or withdrawing a school capability.
  SchoolCapabilityGrantsController: Object.freeze({
    grant: 'ROLE_GRANT',
    withdraw: 'ROLE_GRANT',
  }),
  // Feature 21 FR-025: issuing or revoking an invitation widens or revokes
  // authority, so it needs the same fresh purpose-bound step-up as a grant.
  IdentityInvitationsController: Object.freeze({
    issue: 'ROLE_GRANT',
    revoke: 'ROLE_GRANT',
  }),
  // INV-SEC-221: a reissue is a revoke plus an issue.
  IdentityInvitationReissueController: Object.freeze({
    reissue: 'ROLE_GRANT',
  }),
  // INV-SEC-220: a staff-issued reset link takes over an account's credential,
  // so it needs the same fresh purpose-bound step-up as a grant.
  IdentityRecoveryAssistController: Object.freeze({
    issue: 'ROLE_GRANT',
  }),
  UserRolesController: Object.freeze({
    assignRole: 'ROLE_GRANT',
    updateAccount: 'ROLE_GRANT',
    setRoles: 'ROLE_GRANT',
  }),
  RolesContextsController: Object.freeze({
    createRoleContext: 'ROLE_GRANT',
    updateRoleContext: 'ROLE_GRANT',
    deleteRoleContext: 'ROLE_GRANT',
  }),
  // Deprovisioning removes every grant of the account: a role-grant change.
  UsersDeprovisionController: Object.freeze({
    remove: 'ROLE_GRANT',
  }),
  PlatformTenantsController: Object.freeze({
    // Feature 36 "Lifecycle authority": /platform/tenants/* are platform-operator
    // control-plane operations (tenant-less principal) -> platform-scope purpose.
    createTenant: 'PLATFORM_TENANT_LIFECYCLE',
    updateTenant: 'PLATFORM_TENANT_LIFECYCLE',
    deleteTenant: 'PLATFORM_TENANT_LIFECYCLE',
  }),
  CohortMembershipsController: Object.freeze({
    draft: 'PLATFORM_TENANT_LIFECYCLE',
    publish: 'PLATFORM_TENANT_LIFECYCLE',
  }),
  TenantPlatformLifecycleController: Object.freeze({
    // The global guard delegates ONLY this handler to TenantProvisioningStepUpGuard:
    // its one-use operation-bound proof must never satisfy general lifecycle reads.
    provision: 'PLATFORM_TENANT_LIFECYCLE',
  }),
  // Feature 36 "Step-up for tenant lifecycle" (LB-06-F08): restrict, lift and
  // activate are /platform/tenants/:tenantId/* operator transitions of the
  // tenant-less principal -> platform-scope purpose. The lifecycle authority
  // re-checks the same elevation of the acting session per request
  // (SessionElevationTenancyLifecycleStepUp).
  FeatureCatalogueController: Object.freeze({
    draft: 'PLATFORM_TENANT_LIFECYCLE',
    publish: 'PLATFORM_TENANT_LIFECYCLE',
  }),
  TenantRestrictionController: Object.freeze({
    restrict: 'PLATFORM_TENANT_LIFECYCLE',
    lift: 'PLATFORM_TENANT_LIFECYCLE',
  }),
  TenantSubscriptionTermsController: Object.freeze({
    activate: 'PLATFORM_TENANT_LIFECYCLE',
    activationChoices: 'PLATFORM_TENANT_LIFECYCLE',
  }),
  // Operator issues the first school administrator INVITATION into a named,
  // server-validated tenant/leaf (feature 30 V1 catalogue; INV-AUTHZ-044).
  PlatformAdministratorInvitationsController: Object.freeze({
    issue: 'PLATFORM_ROLE_GRANT',
  }),
  // Feature 33 FR-032 (PROVISIONAL, J199): drafting, publishing and ending the redirect
  // allowlist change where the platform may send people; tenant-less operator.
  RedirectAllowlistLifecycleController: Object.freeze({
    draft: 'PLATFORM_ROLE_GRANT',
    publish: 'PLATFORM_ROLE_GRANT',
    end: 'PLATFORM_ROLE_GRANT',
  }),
});

/** Exact-route delegation; sibling handlers keep their normal elevation policy. */
export function delegatesProvisioningElevation(
  controllerName: string | undefined,
  handlerName: string | undefined,
): boolean {
  return (
    controllerName === 'TenantPlatformLifecycleController' &&
    handlerName === 'provision'
  );
}

/** The purpose a route needs, or null when the route is not mapped. */
export function elevationPurposeFor(
  controllerName: string | undefined,
  handlerName: string | undefined,
): ElevationPurpose | null {
  if (!controllerName || !handlerName) return null;
  if (
    !Object.prototype.hasOwnProperty.call(
      ELEVATION_PURPOSE_ROUTES,
      controllerName,
    )
  )
    return null;
  const handlers = ELEVATION_PURPOSE_ROUTES[controllerName];
  return Object.prototype.hasOwnProperty.call(handlers, handlerName)
    ? handlers[handlerName]
    : null;
}
