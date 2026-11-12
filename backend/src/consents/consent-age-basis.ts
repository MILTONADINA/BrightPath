/**
 * Feature 83 FR-007: the age basis of a consent subject is resolved by the
 * server from the jurisdiction matrix (LB-08), never taken from the client.
 *
 * DENY BY DEFAULT: the counsel-approved jurisdiction matrix with age
 * thresholds does not exist yet, so the default resolver answers UNKNOWN.
 * consentValid() never treats UNKNOWN as adult, so every grant is refused
 * until an approved resolver is bound to CONSENT_AGE_BASIS_RESOLVER.
 */
import { Injectable } from '@nestjs/common';
import type { AgeBasis } from '../privacy-rights/consent-scope.helper';

export type ConsentSubjectKind = 'USER' | 'STUDENT';
export const CONSENT_SUBJECT_KINDS: readonly ConsentSubjectKind[] = [
  'USER',
  'STUDENT',
];

export interface ConsentAgeBasisInput {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly subjectKind: ConsentSubjectKind;
  readonly subjectRef: string;
}

export interface ConsentAgeBasisResolution {
  readonly basis: AgeBasis;
  /** The approved matrix version that produced the basis; null if none. */
  readonly policyVersion: string | null;
}

export interface ConsentAgeBasisResolver {
  resolve(input: ConsentAgeBasisInput): Promise<ConsentAgeBasisResolution>;
}

export const CONSENT_AGE_BASIS_RESOLVER = Symbol('CONSENT_AGE_BASIS_RESOLVER');

@Injectable()
export class UnapprovedJurisdictionAgeBasisResolver
  implements ConsentAgeBasisResolver
{
  resolve(): Promise<ConsentAgeBasisResolution> {
    return Promise.resolve({ basis: 'UNKNOWN', policyVersion: null });
  }
}
