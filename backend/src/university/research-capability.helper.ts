/**
 * BPB-RESEARCH-SUPERVISION FR-001 / FR-007 / US-77.1 - the atomic research
 * capability catalogue.
 *
 * Role labels never grant research authority (CLAUDE.md rule 10). A capability
 * counts only when a current research_capability_grants row names the exact
 * capability, tenant, school and user. An empty table refuses every write that
 * needs the capability. No API route grants a capability; the owner decides who
 * holds it (OWNER-GRANT-001), and that act is logged outside this code.
 *
 * Pure: no Prisma, no clock. The caller loads the rows in tenant, school and
 * holder scope and passes the instant to check against.
 */

import type { ResearchCapabilityId } from '../common/capabilities/research-supervision.capabilities';

export const RESEARCH_CAPABILITY = {
  ETHICS_APPROVE: 'research.ethics.approve',
  SUPERVISOR_ASSIGN: 'research.supervisor.assign',
  RESULT_ISSUE: 'research.result.issue',
  EXAMINER_APPOINT: 'research.examiner.appoint',
  GRANT_ISSUE: 'research.grant.issue',
} as const satisfies Record<string, ResearchCapabilityId>;
export type ResearchCapability = ResearchCapabilityId;

export interface CapabilityGrantRow {
  readonly organization_id: string;
  readonly valid_from: Date;
  readonly valid_to: Date | null;
  readonly revoked_at: Date | null;
}

/** True only when the grant is for this school, not revoked, and in its window. */
export function isCapabilityGrantCurrent(
  grant: CapabilityGrantRow,
  organizationId: string,
  nowMs: number,
): boolean {
  if (grant.organization_id !== organizationId) return false;
  if (grant.revoked_at !== null) return false;
  if (nowMs < grant.valid_from.getTime()) return false;
  return grant.valid_to === null || nowMs < grant.valid_to.getTime();
}
