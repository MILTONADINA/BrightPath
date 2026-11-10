import { Injectable } from '@nestjs/common';

export type RightsAuthorityState = 'verified' | 'unverified' | 'denied';

/**
 * Verifies that a requester is the data subject or holds current authority for
 * them (US-24.3; BP-BLUEPRINT-0349-R03: revoked custody grants nothing, an old
 * enrolment consent box grants nothing).
 *
 * Verified subject identity and guardian/agent authority are owned by feature 21
 * (BPA-IDENTITY-RELATIONSHIPS), which has not landed. Until it does, this
 * service verifies NO requester: every attempt is recorded `unverified` and the
 * case cannot progress past verification. It never reads a consent checkbox.
 * Tests supply their own stub.
 */
@Injectable()
export class LocalePolicyRightsAuthorityService {
  verify(_input: {
    tenantId: string;
    organizationId: string;
    requesterId: string;
    requesterKind: string;
    subjectRef: string | null;
  }): Promise<RightsAuthorityState> {
    return Promise.resolve('unverified');
  }
}
