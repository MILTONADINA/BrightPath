import { ErrorCode } from '../common/errors/error-codes';
import type { EventVersionFacts } from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import { domainError } from './alumni-onboarding-events-contribution.helper';

/**
 * Feature 48 event-operation adapters for facts owned by other features:
 * event versions and audience rules (BPB-ALUMNI-EVENT-MODEL, feature 46),
 * communication and media consent (BPB-ALUMNI-PROFILE-CONSENT, feature 50),
 * purpose approvals and channels (features 09/47) and delivery providers
 * (OWNER-PROVIDER-001). Providers are sandbox adapters only; no live keys.
 */
export interface AlumniEventOpsPorts {
  eventVersion(
    tenantId: string,
    organizationId: string,
    eventId: string,
    version: number,
  ): Promise<(EventVersionFacts & { id: string }) | null>;
  /** Server-derived recipients (participant/profile ids), at most 10 000. */
  deriveAudience(
    tenantId: string,
    organizationId: string,
    audienceRuleVersionId: string,
  ): Promise<string[] | null>;
  providerAdmitted(providerSessionRef: string): boolean;
  communicationConsent(
    tenantId: string,
    organizationId: string,
    recipientId: string,
  ): Promise<{ receiptId: string } | null>;
  /** Current media consent of one identifiable subject for this event. */
  mediaConsentCurrent(
    tenantId: string,
    organizationId: string,
    eventId: string,
    participantId: string,
  ): Promise<boolean>;
  /** Approved thank-you purpose for the event, if any. */
  thanksPurposeApproval(
    tenantId: string,
    organizationId: string,
    eventId: string,
  ): Promise<{ id: string; channel: string } | null>;
  deliver(input: {
    kind: 'event_invitation' | 'thanks';
    deliveryIdentity: string;
    recipientId: string;
    contentRef: string;
  }): Promise<'SENT' | 'FAILED'>;
}

/**
 * Injection token for the event-operation ports. The only value registered in
 * this build is `UNCONFIGURED_EVENT_OPS_PORTS` (alumni-oec.providers.ts), so
 * every operation that needs these facts refuses until an owner-approved
 * adapter is admitted.
 */
export const ALUMNI_EVENT_OPS_PORTS = Symbol('ALUMNI_EVENT_OPS_PORTS');

/** Nothing is configured: every event operation that needs these facts refuses. */
export const UNCONFIGURED_EVENT_OPS_PORTS: AlumniEventOpsPorts = {
  eventVersion: () => Promise.resolve(null),
  deriveAudience: () => Promise.resolve(null),
  providerAdmitted: () => false,
  communicationConsent: () => Promise.resolve(null),
  mediaConsentCurrent: () => Promise.resolve(false),
  thanksPurposeApproval: () => Promise.resolve(null),
  deliver: () => {
    return Promise.reject(domainError(ErrorCode.ALUMNI_PROVIDER_UNADMITTED));
  },
};
