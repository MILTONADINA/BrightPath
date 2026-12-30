import { Injectable } from '@nestjs/common';

export const REFERRAL_AUTHORITY_PORT = 'REFERRAL_AUTHORITY_PORT';
export const REFERRAL_DISPATCH_PORT = 'REFERRAL_DISPATCH_PORT';

/**
 * Current professional authority to issue a referral and the recipient's current
 * authority to receive one (BP-HEALTH-REFERRAL-001). Role rank grants neither; the
 * school's clinical authority policy and the recipient registry supply them (LB-07).
 */
export interface ReferralAuthorityPort {
  hasIssuingAuthority(input: {
    tenantId: string;
    organizationId: string;
    actorId: string;
  }): Promise<boolean>;
  recipientHasAuthority(input: {
    tenantId: string;
    organizationId: string;
    recipientRef: string;
  }): Promise<boolean>;
}

/** The only fields that leave the platform in a referral dispatch. */
export type ReferralProjection = {
  referral_id: string;
  learner_ref: string;
  recipient_ref: string;
  purpose_code: string;
  minimum_summary: string;
  version_no: number;
};

/**
 * Outbound referral adapter. `sent` means the platform transmitted the projection;
 * it never means the recipient received it. `isConfigured` is false until a
 * sandbox or approved adapter is supplied, so nothing is sent without one.
 */
export interface ReferralDispatchPort {
  isConfigured(): boolean;
  send(projection: ReferralProjection): Promise<'sent' | 'refused'>;
}

/** Fail closed: no authority policy is configured, so nobody holds it. */
@Injectable()
export class UnconfiguredReferralAuthority implements ReferralAuthorityPort {
  hasIssuingAuthority(): Promise<boolean> {
    return Promise.resolve(false);
  }
  recipientHasAuthority(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** No adapter is configured: a referral stays `pending` and is never sent. */
@Injectable()
export class UnconfiguredReferralDispatch implements ReferralDispatchPort {
  isConfigured(): boolean {
    return false;
  }
  send(): Promise<'sent' | 'refused'> {
    return Promise.reject(
      new Error('referral dispatch adapter is not configured'),
    );
  }
}
