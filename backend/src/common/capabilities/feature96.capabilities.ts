/**
 * Feature 96 — Identity and Enrolment Workflows: capability vocabulary.
 *
 * Operation ids are placeholders until LB-09 assigns `catalogue_operation_id`s
 * (spec: "operation ids are assigned by LB-09 and are not invented here"), so
 * these keys name the spec's requirement ids instead.
 *
 * Grants are deny-by-default (OWNER-GRANT-001 undecided): a role holds a
 * capability ONLY when listed below, and only the assignments the spec states
 * explicitly are listed — the school administrator for the learner batch and
 * for staff-invitation revocation, the platform operator for administrator-
 * invitation revocation. Role labels never create authority beyond this map;
 * every route still re-checks scope and delegation ceiling server-side.
 */
export const FEATURE96_CAPABILITIES = {
  LEARNER_BATCH_VALIDATE: 'BP-LEARNER-ONBOARD-BATCH-001:validate',
  LEARNER_BATCH_COMMIT: 'BP-LEARNER-ONBOARD-BATCH-001:commit',
  LEARNER_BATCH_READ: 'BP-LEARNER-ONBOARD-BATCH-001:read',
  LEARNER_BATCH_CANCEL: 'BP-LEARNER-ONBOARD-BATCH-001:cancel',
  LEARNER_BATCH_SUPERSEDE: 'BP-LEARNER-ONBOARD-BATCH-001:supersede',
  INVITATION_REVOKE_STAFF: 'BP-INVITATION-REVOKE-001:staff',
  INVITATION_REVOKE_ADMINISTRATOR: 'BP-INVITATION-REVOKE-001:administrator',
} as const;

export type Feature96Capability =
  (typeof FEATURE96_CAPABILITIES)[keyof typeof FEATURE96_CAPABILITIES];

const C = FEATURE96_CAPABILITIES;

/** Explicit role → capability grants; anything absent is denied. */
export const FEATURE96_ROLE_GRANTS: Readonly<
  Record<string, readonly Feature96Capability[]>
> = {
  admin: [
    C.LEARNER_BATCH_VALIDATE,
    C.LEARNER_BATCH_COMMIT,
    C.LEARNER_BATCH_READ,
    C.LEARNER_BATCH_CANCEL,
    C.LEARNER_BATCH_SUPERSEDE,
    C.INVITATION_REVOKE_STAFF,
  ],
  principal: [C.INVITATION_REVOKE_STAFF],
  owner: [C.INVITATION_REVOKE_STAFF],
  platform_admin: [C.INVITATION_REVOKE_ADMINISTRATOR],
};

export function feature96RoleHasCapability(
  role: string,
  capability: Feature96Capability,
): boolean {
  return FEATURE96_ROLE_GRANTS[role]?.includes(capability) ?? false;
}
