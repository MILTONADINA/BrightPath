import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** The policy kind both schools must publish before a transfer (FR-018, FR-022). */
export const TRANSFER_POLICY_KIND = 'transfer' as const;

/** Closed list of transfer gates; a 422 enumerates the unmet ones. */
export const EMPLOYMENT_TRANSFER_GATES = [
  'source_authority_current',
  'destination_authority_current',
  'consent_or_legal_requirement',
  'source_transfer_policy_published',
  'destination_transfer_policy_published',
] as const;
export type EmploymentTransferGate = (typeof EMPLOYMENT_TRANSFER_GATES)[number];

/**
 * Recording a transfer moves no terms, compensation or employing school by itself
 * in this build (FR-018): the staff row, salary and payroll are never written.
 */
export const EMPLOYMENT_TRANSFER_EFFECT = {
  employingSchoolChanged: false,
  termsChanged: false,
  compensationChanged: false,
} as const;

export interface TransferGateFacts {
  sourceAuthorityCurrent: boolean;
  destinationAuthorityCurrent: boolean;
  consentVerified: boolean;
  legalRequirementRecorded: boolean;
  sourcePolicyId: string | null;
  destinationPolicyId: string | null;
}

/** Every unmet gate, in the closed order above. Never short-circuits. */
export function missingTransferGates(
  facts: TransferGateFacts,
): EmploymentTransferGate[] {
  const missing: EmploymentTransferGate[] = [];
  if (!facts.sourceAuthorityCurrent) missing.push('source_authority_current');
  if (!facts.destinationAuthorityCurrent)
    missing.push('destination_authority_current');
  if (!facts.consentVerified && !facts.legalRequirementRecorded) {
    missing.push('consent_or_legal_requirement');
  }
  if (!facts.sourcePolicyId) missing.push('source_transfer_policy_published');
  if (!facts.destinationPolicyId)
    missing.push('destination_transfer_policy_published');
  return missing;
}

export function assertTransferGatesSatisfied(
  missing: readonly EmploymentTransferGate[],
): void {
  if (missing.length > 0) {
    throw new DomainException(
      ErrorCode.EMPLOYMENT_TRANSFER_GATES_MISSING,
      'The transfer cannot be recorded until every required gate is satisfied',
      { missing_gates: [...missing] },
    );
  }
}

/** A transfer names a different destination school (400 otherwise). */
export function assertDistinctSchools(
  sourceId: string,
  destinationId: string,
): void {
  if (sourceId === destinationId) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'The destination school must differ from the current employing school',
    );
  }
}

/** Consent counts only when its reference is present and it was verified. */
export function consentVerified(dto: {
  consent_ref?: string;
  consent_verified?: boolean;
}): boolean {
  return Boolean(dto.consent_ref) && dto.consent_verified === true;
}
