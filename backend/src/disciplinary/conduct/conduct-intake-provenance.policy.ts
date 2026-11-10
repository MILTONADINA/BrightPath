import { ConductGateError } from './conduct-errors';

/**
 * FR-004 (BP-BLUEPRINT-0737-001) and the intake half of FR-001
 * (BP-BLUEPRINT-0734-001). Intake provenance is minimal, stores the narrative as
 * reported, and never sets a finding, sanction or criminal label.
 */

/** Labels that assert a criminal or external outcome. Denied without referral authority. */
export const UNSUPPORTED_LABELS = [
  'criminal',
  'crime',
  'police',
  'arrest',
  'prosecution',
  'external',
  'external_outcome',
] as const;

export interface IntakeProvenanceInput {
  reporterUserId: string;
  reporterContactPermitted: boolean;
  narrative: string;
  occurredAt: string;
  reportedAt: string;
  schoolTimeZone: string;
  vocabularyVersion: string;
  policyVersion: string;
  label?: string | null;
  externalReferralRequested?: boolean;
  referralAuthorityCurrent?: boolean;
}

export interface IntakeProvenance {
  reporterUserId: string;
  reporterContactPermitted: boolean;
  /** Stored exactly as the reporter wrote it. */
  narrative: string;
  occurredAtInstant: string;
  reportedAtInstant: string;
  schoolTimeZone: string;
  vocabularyVersion: string;
  policyVersion: string;
  /** Learner-facing status at intake. Never a finding. */
  learnerStatus: 'allegation';
  triage: 'pending';
}

function parseInstant(value: string): string {
  const millis = Date.parse(value);
  if (Number.isNaN(millis)) {
    throw new ConductGateError('INVALID_INSTANT', 'Invalid event instant');
  }
  return new Date(millis).toISOString();
}

function assertTimeZone(zone: string): void {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
  } catch {
    throw new ConductGateError('INVALID_TIME_ZONE', 'Invalid school time zone');
  }
}

export function buildIntakeProvenance(
  input: IntakeProvenanceInput,
): IntakeProvenance {
  if (
    input.narrative.trim() === '' ||
    input.vocabularyVersion.trim() === '' ||
    input.policyVersion.trim() === ''
  ) {
    throw new ConductGateError(
      'MISSING_PROVENANCE',
      'Intake needs a narrative, vocabulary version and policy version',
    );
  }
  assertTimeZone(input.schoolTimeZone);
  const occurredAtInstant = parseInstant(input.occurredAt);
  const reportedAtInstant = parseInstant(input.reportedAt);
  if (occurredAtInstant > reportedAtInstant) {
    throw new ConductGateError(
      'INVALID_INSTANT',
      'An incident cannot be reported before it occurred',
    );
  }

  const label = (input.label ?? '').trim().toLowerCase();
  const labelIsUnsupported = (UNSUPPORTED_LABELS as readonly string[]).includes(
    label,
  );
  const referralAuthorityCurrent = input.referralAuthorityCurrent === true;
  if (labelIsUnsupported && !referralAuthorityCurrent) {
    throw new ConductGateError(
      'LABEL_DENIED',
      'A criminal or external-outcome label needs a current referral authority',
    );
  }
  if (input.externalReferralRequested === true && !referralAuthorityCurrent) {
    throw new ConductGateError(
      'EXTERNAL_REFERRAL_UNAUTHORIZED',
      'External referral is a separate operation that needs its own authority',
    );
  }

  return {
    reporterUserId: input.reporterUserId,
    reporterContactPermitted: input.reporterContactPermitted,
    narrative: input.narrative,
    occurredAtInstant,
    reportedAtInstant,
    schoolTimeZone: input.schoolTimeZone,
    vocabularyVersion: input.vocabularyVersion,
    policyVersion: input.policyVersion,
    learnerStatus: 'allegation',
    triage: 'pending',
  };
}
