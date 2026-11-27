import { Injectable } from '@nestjs/common';
import type { CounselingCapabilityId } from '../common/capabilities/counseling.capabilities';

/** Named handles onto the closed capability ids (see counseling.capabilities.ts). */
export const COUNSELING_CAPABILITY = {
  REFERRAL_CREATE: 'counseling.referral.create',
  DISCLOSE_REQUEST: 'counseling.disclose.request',
  DISCLOSE_AUTHORIZE: 'counseling.disclose.authorize',
  DISCLOSE_RECEIVE: 'counseling.disclose.receive',
  SAFEGUARDING_READ: 'counseling.safeguarding.read',
  SAFEGUARDING_HOLD: 'counseling.safeguarding.hold',
  SAFEGUARDING_RELEASE: 'counseling.safeguarding.release',
  CASE_READ: 'counseling.case.read',
  NOTE_READ: 'counseling.note.read',
  NOTE_WRITE: 'counseling.note.write',
  POLICY_DRAFT: 'counseling.policy.draft',
  POLICY_PUBLISH: 'counseling.policy.publish',
  CASE_OPEN: 'counseling.case.open',
  CASE_REASSIGN: 'counseling.case.reassign',
  PLAN_WRITE: 'counseling.plan.write',
  SAFETY_ACT: 'counseling.safety.act',
  SESSION_READ: 'counseling.session.read',
  SESSION_WRITE: 'counseling.session.write',
  WELFARE_READ: 'counseling.welfare.read',
  WELFARE_WRITE: 'counseling.welfare.write',
  STATISTICS_READ: 'counseling.statistics.read',
} as const satisfies Record<string, CounselingCapabilityId>;

/**
 * Source of counseling capabilities. OWNER-GRANT-001 is OPEN: until it is
 * decided, role labels create no authority and grant operations stay disabled.
 * This service therefore grants no capability from any source; every counseling
 * operation that needs one is refused. There is no grant table and no grant
 * route (CTO decision, 2026-11-10). Tests supply their own stub.
 */
@Injectable()
export class CounselingCapabilityService {
  has(
    _tenantId: string,
    _organizationId: string,
    _actorId: string,
    _capability: string,
  ): Promise<boolean> {
    return Promise.resolve(false);
  }

  /** The schools of the tenant in which the actor holds the capability. */
  organizationsWith(
    _tenantId: string,
    _actorId: string,
    _capability: CounselingCapabilityId,
  ): Promise<string[]> {
    return Promise.resolve([]);
  }
}
