import { Injectable } from '@nestjs/common';

export const SCREENING_CONSENT_PORT = 'SCREENING_CONSENT_PORT';
export const SCREENING_PROTOCOL_PORT = 'SCREENING_PROTOCOL_PORT';

/**
 * Consent for a screening observation, read server-side from the consent owner
 * (LB-07 / consent records), never from the request. Typed seam until that source
 * is verified.
 */
export interface ScreeningConsentPort {
  hasScreeningConsent(input: {
    tenantId: string;
    organizationId: string;
    learnerId: string;
    protocolId: string;
  }): Promise<{ consentReference: string } | null>;
}

/**
 * Approved screening protocol registry: the units a named protocol version
 * accepts. Null means the protocol version is not approved (BP-HEALTH-SCREENING).
 */
export interface ScreeningProtocolPort {
  approvedUnits(input: {
    tenantId: string;
    protocolId: string;
    protocolVersion: number;
  }): Promise<readonly string[] | null>;
}

/** Fail closed: no consent source is configured, so no learner is consented. */
@Injectable()
export class UnconfiguredScreeningConsent implements ScreeningConsentPort {
  hasScreeningConsent(): Promise<null> {
    return Promise.resolve(null);
  }
}

/** Fail closed: no protocol registry is configured, so no version is approved. */
@Injectable()
export class UnconfiguredScreeningProtocols implements ScreeningProtocolPort {
  approvedUnits(): Promise<null> {
    return Promise.resolve(null);
  }
}
