/**
 * Capability ids for the admissions feature (feature 04, working labels until the
 * ADR-007 catalogue binds `catalogue_operation_id` values, LB-09). One capability
 * per transition: a role title or rank never creates any of them, and reviewer,
 * decision-maker, offer-issuer and appeals reviewer stay distinct (SoD).
 *
 * Grants are deny-by-default under OWNER-GRANT-001: no grant source exists yet,
 * so every capability-gated admissions operation refuses until one is bound.
 */
export const ADMISSIONS_CAPABILITIES = [
  'admissions.evidence_request',
  'admissions.review',
  'admissions.capacity_reserve',
  'admissions.decide',
  'admissions.offer_issue',
  'admissions.correct',
  'admissions.appeal_file',
  'admissions.appeal_resolve',
  'admissions.lead_review',
  'admissions.lead_follow_up',
  'admissions.lead_convert',
] as const;

export type AdmissionsCapability = (typeof ADMISSIONS_CAPABILITIES)[number];
