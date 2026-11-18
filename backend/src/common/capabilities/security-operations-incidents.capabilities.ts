/**
 * Feature 81 capability vocabulary for the privacy/security incident register
 * (control-plane class). Role labels, rank and wildcards never grant these:
 * OWNER-GRANT-001 is undecided, so no source grants any of them today
 * (deny-by-default). Per-incident handling additionally needs a live,
 * time-bounded privacy_incident_access_grants row (FR-013).
 */
export const SECURITY_OPERATIONS_INCIDENTS_CAPABILITY = {
  REPORT: 'privacy_incident.register.report',
  GRANT_ISSUE: 'privacy_incident.grant.issue',
  DECISION_RECORD: 'privacy_incident.decision.record',
} as const;

export const SECURITY_OPERATIONS_INCIDENTS_CAPABILITIES = Object.values(
  SECURITY_OPERATIONS_INCIDENTS_CAPABILITY,
);

export type SecurityOperationsIncidentsCapability =
  (typeof SECURITY_OPERATIONS_INCIDENTS_CAPABILITY)[keyof typeof SECURITY_OPERATIONS_INCIDENTS_CAPABILITY];

/**
 * Deny-by-default capability source. Until OWNER-GRANT-001 names a grant
 * source, every capability check answers false for every actor.
 */
export function hasSecurityOperationsIncidentsCapability(
  _actorId: string,
  _capability: SecurityOperationsIncidentsCapability,
): boolean {
  return false;
}
