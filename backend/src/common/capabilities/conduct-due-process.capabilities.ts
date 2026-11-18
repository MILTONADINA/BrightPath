/**
 * Feature 60 (conduct due process) capability vocabulary.
 *
 * A capability is held through an explicit grant or assignment row (a safety
 * assignment, a purpose grant), never through a role label. OWNER-GRANT-001:
 * who issues these grants is an open owner decision, so no route issues one and
 * every operation gated on a capability refuses until a grant row exists.
 */
export const CONDUCT_DUE_PROCESS_CAPABILITIES = [
  'conduct_safety_authority',
  'conduct_retention_operator',
  'conduct_purpose_allegation',
  'conduct_purpose_witness',
  'conduct_purpose_protected_evidence',
  'conduct_purpose_safeguarding',
  'conduct_purpose_appeal',
  'conduct_purpose_outcome',
] as const;

export type ConductDueProcessCapability =
  (typeof CONDUCT_DUE_PROCESS_CAPABILITIES)[number];

/** The capability that may record an emergency protective measure. */
export const CONDUCT_SAFETY_AUTHORITY_CAPABILITY: ConductDueProcessCapability =
  'conduct_safety_authority';

/** The capability that may execute a reviewed conduct retention plan. */
export const CONDUCT_RETENTION_OPERATOR_CAPABILITY: ConductDueProcessCapability =
  'conduct_retention_operator';

/** The capability a purpose grant on `partition` confers. */
export function conductPurposeCapability(
  partition:
    | 'allegation'
    | 'witness'
    | 'protected_evidence'
    | 'safeguarding'
    | 'appeal'
    | 'outcome',
): ConductDueProcessCapability {
  return `conduct_purpose_${partition}`;
}
