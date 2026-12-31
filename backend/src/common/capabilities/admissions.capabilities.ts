import type { PrincipalOperationMetadata } from './principal-capabilities.capabilities';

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
  // School-named, explicit operation grants only; no role inherits publishing.
  'admissions.evidence_criteria_publish',
  'admissions.offer_terms_publish',
  'admissions.expiry_policy_publish',
  'admissions.capacity_publish',
  'admissions.evidence_request',
  // FR-002 evidence responses: receipt (reserve + confirm into private file
  // custody) and verification are separate capabilities, so receiving evidence
  // never verifies it. Deny-by-default under OWNER-GRANT-001.
  'admissions.evidence_receive',
  'admissions.evidence_verify',
  'admissions.review',
  'admissions.capacity_reserve',
  'admissions.decide',
  'admissions.offer_issue',
  // FR-007 / FR-009: applicant-side transitions. Held only with current applicant
  // or representative authority (AdmissionsRespondentAuthorityPort); a staff role
  // never answers for the applicant. Deny-by-default under OWNER-GRANT-001.
  'admissions.offer_respond',
  'admissions.application_withdraw',
  'admissions.correct',
  'admissions.appeal_file',
  'admissions.appeal_resolve',
  // Read side (FR-003, FR-005, FR-018): the applications queue and application
  // read model. Holding it grants no transition; the reviewer packet still needs
  // 'admissions.review' and lead follow-up history reuses 'admissions.lead_review'.
  'admissions.application_read',
  'admissions.lead_review',
  'admissions.lead_follow_up',
  'admissions.lead_convert',
] as const;

export type AdmissionsCapability = (typeof ADMISSIONS_CAPABILITIES)[number];

/** Shared grant-registry projection; importing vocabulary never issues a grant.
 * The registry owner must compose this into PRINCIPAL_OPERATION_METADATA.
 * Deliberately no side-effect mutation or second grant issuer here.
 */
export const ADMISSIONS_PUBLICATION_OPERATIONS = Object.fromEntries(
  ADMISSIONS_CAPABILITIES.slice(0, 4).map((operationId) => [
    operationId,
    {
      operationId,
      scope: 'SCHOOL',
      relationship: 'NONE',
      purpose: 'NONE',
      time: 'GRANT_WINDOW',
      mfa: 'REQUIRED',
      duty: 'NONE',
      delegable: false,
      paths: ['request', 'replay'],
    } satisfies PrincipalOperationMetadata,
  ]),
);
