/**
 * BPB-RESEARCH-SUPERVISION FR-001 - the research capability vocabulary.
 *
 * The one place this feature's capability ids are defined. Role labels never
 * grant them (CLAUDE.md rule 10); a capability counts only when a current
 * research_capability_grants row names it. No grant source exists yet
 * (OWNER-GRANT-001), so a capability-gated operation refuses until one does.
 * The database CHECK constraint on research_capability_grants.capability mirrors
 * this list.
 */
export const RESEARCH_CAPABILITY_IDS = [
  'research.ethics.approve',
  'research.supervisor.assign',
  'research.result.issue',
  'research.examiner.appoint',
  // Feature 77 FR-002 / FR-010 / FR-022: issuing a research data purpose grant.
  // Not yet in the database CHECK constraint: the widening migration waits on
  // its gate [73] restore-note declarations, so until it lands no row can hold
  // this capability and every grant issuance is refused (fail closed).
  'research.grant.issue',
] as const;

export type ResearchCapabilityId = (typeof RESEARCH_CAPABILITY_IDS)[number];
