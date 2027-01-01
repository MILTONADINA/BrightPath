import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { CommunicationCapability } from '../../common/capabilities/communication.capabilities';
import {
  COMM_CAPABILITY_NOT_GRANTED,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import {
  deriveCaseSchools,
  type CaseOrigin,
  type CaseSchoolClient,
} from './comm-moderation-school.helper';
import { moderationActingSchool } from './comm-moderation-acting-school.interceptor';
import {
  moderationSchools,
  type ModerationGrantDb,
} from './comm-moderation-grant-reads.helper';
import { MODERATION_CASE_UNAVAILABLE } from './comm-moderation-rules.helper';

/**
 * features/feature-09 FR-024.b. A moderator holds the act's capability at the
 * case's own school. `secondFactorVerified` comes from this request's session.
 */
export interface ModerationAsk {
  tenantId: string;
  actorId: string;
  capability: CommunicationCapability;
  secondFactorVerified?: boolean;
}

const logger = new Logger('CommModeration');

/**
 * The schools where the caller holds the capability; none is a refusal, made
 * before any case is read. A step-up refusal passes through, marked as having
 * had no effect (it is only ever asked before the first write).
 */
export async function heldModerationSchools(
  grants: CommCapabilityGrantSource,
  ask: ModerationAsk,
  db: ModerationGrantDb,
): Promise<string[]> {
  let schools: string[] = [];
  try {
    schools = await moderationSchools(grants, ask, db);
  } catch (error) {
    if (
      error instanceof DomainException &&
      error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
    )
      throw Object.assign(error, { provenNoEffect: true as const });
    schools = [];
  }
  const acting = moderationActingSchool();
  if (acting) schools = schools.filter((school) => school === acting);
  else if (acting === null && schools.length > 1) schools = [];
  if (schools.length === 0) {
    logger.warn(`Denied capability ${ask.capability}`);
    throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
  }
  return schools;
}

/** A case of another school, or of none, is as if it did not exist. */
export async function assertCaseSchoolHeld(
  client: CaseSchoolClient,
  tenantId: string,
  origin: CaseOrigin,
  held: readonly string[],
): Promise<string> {
  const schools = await deriveCaseSchools(client, tenantId, [origin]);
  const school = schools.get(origin.reportId);
  if (!school || !held.includes(school))
    throw new NotFoundException(MODERATION_CASE_UNAVAILABLE);
  return school;
}
