/**
 * Feature 16 portal capability grants (FR-020, OWNER-GRANT-001).
 *
 * The portal offers an employment case action only when the server snapshot
 * names that capability for this principal. An empty or missing snapshot
 * grants nothing. Role labels never appear here.
 */
export const EMPLOYMENT_PORTAL_CAPABILITIES = [
  'employment.appeal.review',
  'employment.case.assign',
  'employment.complaint.create',
  'employment.decision.commit',
  'employment.evidence.add',
  'employment.finding.record',
  'employment.investigation.open',
  'employment.restore.apply',
] as const;

export type EmploymentPortalCapability = (typeof EMPLOYMENT_PORTAL_CAPABILITIES)[number];

export function employmentCapabilityGranted(
  granted: readonly string[] | null | undefined,
  capability: string,
): boolean {
  if (!granted || granted.length === 0) return false;
  return granted.includes(capability);
}
