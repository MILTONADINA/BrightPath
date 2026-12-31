import { sessionFactorProven } from '../auth/role-grants/session-second-factor';
import { Injectable } from '@nestjs/common';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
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
 * Source of counseling capabilities: the stored named grant, answered by the
 * one school-capability reader (feature 30 FR-072; feature 10 FR-007,
 * PROVISIONAL). A role label creates no authority, and an id the school
 * catalogue does not list is refused. `actorId` is the real signed-in person:
 * callers refuse impersonation first. No counseling route has a proven second
 * factor to pass, so an id that needs one admits nobody.
 */
@Injectable()
export class CounselingCapabilityService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One school, already known from the record asked about. The reader's step-up
   * refusal is answered as no: thrown here, it would tell a holder that the
   * record exists, where FR-007 gives one existence-hiding refusal.
   */
  async has(
    tenantId: string,
    organizationId: string,
    actorId: string,
    capability: string,
  ): Promise<boolean> {
    try {
      return await holdsCapability(
        tenantId,
        organizationId,
        capability,
        actorId,
        new Date(),
        this.prisma,
        sessionFactorProven(actorId),
      );
    } catch (error) {
      if (
        error instanceof DomainException &&
        error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
      )
        return false;
      throw error;
    }
  }

  /**
   * The schools of the tenant in which the actor holds the capability. Names no
   * record, so the reader's step-up refusal reaches the caller.
   */
  organizationsWith(
    tenantId: string,
    actorId: string,
    capability: CounselingCapabilityId,
  ): Promise<string[]> {
    return schoolsHolding(
      tenantId,
      actorId,
      capability,
      new Date(),
      this.prisma,
      sessionFactorProven(actorId),
    );
  }
}
