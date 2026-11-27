import { Injectable } from '@nestjs/common';

/**
 * Identity facts mentorship needs but does not own: which alumni record an
 * actor is bound to (BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION, not on dev) and
 * whether a learner is eligible under the age/guardian rules (LB-08 matrix,
 * open). O-45-3: learner mentorship stays disabled until counsel's minors rules
 * and guardian identity exist, so the default answers "not bound / ineligible".
 */
export const ALUMNI_MENTORSHIP_IDENTITY = Symbol('ALUMNI_MENTORSHIP_IDENTITY');

export interface LearnerEligibility {
  learnerId: string;
  basis: string;
  guardianConsentId: string | null;
}

export interface AlumniMentorshipIdentityPort {
  boundAlumniId(
    tenantId: string,
    organizationId: string,
    userId: string,
  ): Promise<string | null>;

  learnerEligibility(
    tenantId: string,
    organizationId: string,
    userId: string,
    at: Date,
  ): Promise<LearnerEligibility | null>;
}

@Injectable()
export class UnboundAlumniMentorshipIdentity implements AlumniMentorshipIdentityPort {
  boundAlumniId(): Promise<string | null> {
    return Promise.resolve(null);
  }

  learnerEligibility(): Promise<LearnerEligibility | null> {
    return Promise.resolve(null);
  }
}
