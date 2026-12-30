import { Injectable } from '@nestjs/common';

/** Injection tokens for the clinical ports (LB-07 / BPA-IDENTITY-RELATIONSHIPS). */
export const CLINICAL_CONSENT_PORT = 'CLINICAL_CONSENT_PORT';
export const CLINICAL_AUTHORITY_PORT = 'CLINICAL_AUTHORITY_PORT';

/**
 * Consent/assent is read server-side at commit from the consent owner, never
 * from the request (feature-07 Data Ownership). The consent source is not yet a
 * verified input, so the port is a typed seam.
 */
export interface ClinicalConsentPort {
  assentForCorrection(input: {
    tenantId: string;
    organizationId: string;
    learnerId: string;
    actorId: string;
  }): Promise<boolean>;
}

/**
 * Clinical capability for encounter correction. Role rank never grants it
 * (INV-AUTHZ-001); the school's configured clinical authority policy does.
 */
export interface ClinicalAuthorityPort {
  hasEncounterCorrectionAuthority(input: {
    tenantId: string;
    organizationId: string;
    actorId: string;
  }): Promise<boolean>;
}

/** Fail closed: no consent source is configured, so no correction is consented. */
@Injectable()
export class UnconfiguredClinicalConsent implements ClinicalConsentPort {
  assentForCorrection(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** Fail closed: no clinical authority policy is configured, so no actor holds it. */
@Injectable()
export class UnconfiguredClinicalAuthority implements ClinicalAuthorityPort {
  hasEncounterCorrectionAuthority(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
