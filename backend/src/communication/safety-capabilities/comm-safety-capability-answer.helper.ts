/**
 * features/feature-09 FR-027. One authority question, three answers. A grant is
 * `held` only when the operations' own requireCommCapability passes, and an
 * admission only when their own requireEmergencyAdmission does. Each source is
 * asked first so that an ordinary "no" is not logged as a denial (a read is not
 * a denied operation) and so that a failed grant call, which the grant function
 * turns into a refusal, stays visible here as `undetermined`.
 */
import { NotFoundException } from '@nestjs/common';
import {
  requireEmergencyAdmission,
  type CommEmergencyAdmissionRequest,
  type CommEmergencyAdmissionSource,
} from '../emergency/comm-emergency-admission';
import {
  requireCommCapability,
  type CommCapabilityGrantSource,
  type CommCapabilityRequest,
} from '../outbox/comm-capability-grants';
import {
  moderationSchools,
  type ModerationGrantDb,
} from '../moderation/comm-moderation-grant-reads.helper';

export type AuthorityAnswer = 'held' | 'not_held' | 'undetermined';

export async function answerEmergencyAdmission(
  source: CommEmergencyAdmissionSource,
  request: CommEmergencyAdmissionRequest,
): Promise<AuthorityAnswer> {
  try {
    if ((await source.isAdmitted(request)) !== true) return 'not_held';
    await requireEmergencyAdmission(source, request);
    return 'held';
  } catch (error) {
    // The disabled-operation refusal is a "no"; anything else is no answer.
    return error instanceof NotFoundException ? 'not_held' : 'undetermined';
  }
}

export async function answerCommGrant(
  source: CommCapabilityGrantSource,
  request: CommCapabilityRequest,
): Promise<AuthorityAnswer> {
  let failed = false;
  const watched: CommCapabilityGrantSource = {
    isGranted: async (asked) => {
      try {
        return await source.isGranted(asked);
      } catch (error) {
        failed = true;
        throw error;
      }
    },
  };
  try {
    if ((await watched.isGranted(request)) !== true) return 'not_held';
    await requireCommCapability(watched, request);
    return 'held';
  } catch {
    return failed ? 'undetermined' : 'not_held';
  }
}

/**
 * FR-024.b: moderation operations ask which schools hold the capability and then
 * check the case's school, so the projection asks the same first question. A
 * refusal for want of a second factor, or a failed read, is no answer.
 */
export async function answerCommSchools(
  source: CommCapabilityGrantSource,
  request: Parameters<
    NonNullable<CommCapabilityGrantSource['schoolsGranted']>
  >[0],
  db: ModerationGrantDb,
): Promise<AuthorityAnswer> {
  try {
    const schools = await moderationSchools(source, request, db);
    return schools.length > 0 ? 'held' : 'not_held';
  } catch {
    return 'undetermined';
  }
}
