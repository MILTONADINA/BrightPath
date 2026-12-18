/**
 * Coded refusal from a conduct policy gate (feature 60). The message is a fixed
 * sentence and never carries a learner, reporter or witness identifier, so it
 * can be logged safely (BP-GLOBAL denial-logging rule).
 */
export type ConductGateCode =
  | 'LABEL_DENIED'
  | 'EXTERNAL_REFERRAL_UNAUTHORIZED'
  | 'INVALID_INSTANT'
  | 'INVALID_TIME_ZONE'
  | 'MISSING_PROVENANCE'
  | 'AUTOMATION_REFUSED'
  | 'DANGEROUSNESS_LABEL_DENIED'
  | 'PROTECTED_SOURCE_DENIED'
  | 'DISCLOSURE_DENIED'
  | 'EXPORT_DENIED'
  | 'POLICY_MISSING'
  | 'POLICY_EXPIRED'
  | 'NOTICE_MISSING'
  | 'ACCOMMODATION_MISSING'
  | 'ADVOCATE_UNAVAILABLE'
  | 'PANEL_CONFLICT'
  | 'REASONS_MISSING'
  | 'PROOF_NOT_MET'
  | 'SEPARATION_VIOLATION'
  | 'EXECUTION_NOT_PERMITTED'
  | 'STAY_ACTIVE'
  | 'FINDING_OVERTURNED'
  | 'FINDING_NOT_VALID'
  | 'RIGHTS_CONFLICT'
  | 'OUTCOME_NOT_FOR_FINDING'
  | 'OUTCOME_NOT_PERMITTED'
  | 'MONEY_NOT_DECIMAL'
  | 'MONEY_ON_SANCTION'
  | 'APPEAL_OUT_OF_WINDOW'
  | 'REVIEWER_CONFLICT'
  | 'RESTORATION_NOT_OVERTURNED'
  | 'CHANNEL_UNAVAILABLE'
  | 'LOCAL_CUSTOM_BYPASS'
  | 'RESTORATIVE_COERCED'
  | 'RETALIATION'
  | 'PROTECTIVE_MEASURE_INVALID'
  | 'CONFLICT_UNDECLARED'
  | 'CONFLICT_DECLARED'
  | 'PURPOSE_NOT_GRANTED'
  | 'CUSTODY_BROKEN'
  | 'RETENTION_HELD'
  | 'RETENTION_SEALED'
  | 'RECEIPT_INVALID'
  | 'APPROVER_MISSING';

export class ConductGateError extends Error {
  constructor(
    readonly code: ConductGateCode,
    message: string,
  ) {
    super(message);
    this.name = 'ConductGateError';
  }
}
