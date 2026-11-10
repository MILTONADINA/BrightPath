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
  | 'DISCLOSURE_DENIED'
  | 'EXPORT_DENIED';

export class ConductGateError extends Error {
  constructor(
    readonly code: ConductGateCode,
    message: string,
  ) {
    super(message);
    this.name = 'ConductGateError';
  }
}
