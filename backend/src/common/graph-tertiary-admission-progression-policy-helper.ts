/**
 * BPB-TERTIARY-ADMISSION-PROGRESSION D2 - canonical policy-helper anchor.
 *
 * A thin re-export barrel of the pure tertiary policy functions the feature
 * spec lists under "Policy functions (D2 helper, pure)" (feature 84, API
 * Requirements), plus the pure companions those functions are evaluated
 * with. It adds NO logic, no default value and no I/O: every verdict is
 * computed by the existing helpers in backend/src/tertiary, so the D2 anchor
 * spec proves exactly the code the services run.
 *
 * Spec: features/feature-84-tertiary-admission-progression.md (FR-001..FR-017,
 * US-84.1..US-84.10).
 */
export {
  TERTIARY_FEATURE,
  TERTIARY_POLICY_KINDS,
  TERTIARY_STANDALONE_IDS,
  TERTIARY_TRANSITIONS,
  policyForTransition,
  validateReconciliationCoverage,
  type PolicyVerdict,
  type SuppliedPolicyVersions,
  type TertiaryPolicyKind,
  type TertiaryPolicyRef,
  type TertiaryProfile,
  type TertiaryTransition,
} from '../tertiary/tertiary-policy.helper';

export {
  REVIEWER_PACKET_FIELDS,
  admissionDecisionAllowed,
  equivalencyValid,
  evidenceUsable,
  inquiryVisible,
  nextWaitlistPosition,
  reviewerConflict,
  reviewerPacketEvidence,
  waitlistOfferCount,
  type AdmissionDecisionInput,
  type AdmissionEvidenceState,
  type AdmissionVerdict,
  type InquiryOffering,
  type TertiaryEvidenceRef,
} from '../tertiary/tertiary-admission-rules.helper';

export {
  admissionIdentifierAllowed,
  formatAdmissionIdentifier,
  type AdmissionNumberFormat,
} from '../tertiary/tertiary-identifier.helper';

export {
  classifyAward,
  clearanceMayRestrict,
  deferralIntervalAllowed,
  deferralVisibility,
  reinstatementRefusals,
  standingDecisionAllowed,
  type AwardPolicyBody,
  type CourseResult,
  type DeferralStatusFacts,
  type StandingRule,
} from '../tertiary/tertiary-progression-rules.helper';

export {
  attendanceAllowed,
  ceremonyRegistrationAllowed,
  certificateContent,
  certificateVerifies,
  invitationDispatchAllowed,
  type CertificateContentFacts,
} from '../tertiary/tertiary-graduation-rules.helper';
