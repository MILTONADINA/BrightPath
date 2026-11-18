import { ForbiddenException, Logger } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import {
  RECIPIENT_LINK_PURPOSES,
  type RecipientLinkPurpose,
} from '../dto/comm-recipient-link.dto';
import { ACTIVE_STATES } from '../recipient-link-rules.helper';
import {
  VOICE_PURPOSE_NOT_PERMITTED,
  VOICE_RELATIONSHIP_NOT_CURRENT,
} from './voice-contact.constants';
import type { VoiceChannelProfile } from './voice-channel-profile';

/**
 * features/feature-09 FR-020 (BP-COMMS-VOICE-CONTACT-001); BLUEPRINT.md 10.4:
 * "Voice/click-to-call reveals a number only for the exact current relationship
 * and purpose." Prisma connects as service_role and bypasses RLS, so every read
 * here carries tenant_id and the learner's school (organization_id) predicate.
 */

const logger = new Logger('VoiceContact');

type VoicePrisma = Pick<
  PrismaService,
  'students' | 'comm_recipient_relationships' | 'guardians'
>;

export interface VoiceRelationshipTarget {
  tenantId: string;
  organizationId: string;
  learnerRef: string;
  guardianRef: string;
  purpose: string;
}

/** One refusal for every "no number for you" reason (no existence leak). */
export function voiceRelationshipNotCurrentError(): ForbiddenException {
  return new ForbiddenException({
    code: VOICE_RELATIONSHIP_NOT_CURRENT,
    message: 'No current contact relationship permits this call',
  });
}

export function voicePurposeNotPermittedError(): ForbiddenException {
  return new ForbiddenException({
    code: VOICE_PURPOSE_NOT_PERMITTED,
    message: 'This contact purpose is not permitted for voice',
  });
}

function isRecipientLinkPurpose(value: string): value is RecipientLinkPurpose {
  return (RECIPIENT_LINK_PURPOSES as readonly string[]).includes(value);
}

/**
 * The call purpose must be an existing relationship purpose AND one the active
 * profile admits for calling. Enabling calling never permits a new purpose.
 */
export function assertVoiceCallPurpose(
  purpose: string,
  profile: VoiceChannelProfile,
): RecipientLinkPurpose {
  if (!isRecipientLinkPurpose(purpose)) throw voicePurposeNotPermittedError();
  const admitted = profile.callPurposes.filter(isRecipientLinkPurpose);
  if (!admitted.includes(purpose)) throw voicePurposeNotPermittedError();
  return purpose;
}

/** The actor's own school scope must include the school named by the request. */
export function assertSchoolInActorScope(
  scope: ActorOrganizationScope | undefined,
  organizationId: string,
): void {
  if (!scope) throw voiceRelationshipNotCurrentError();
  if (scope.tenantWide) return;
  if (!scope.organizationIds.includes(organizationId)) {
    throw voiceRelationshipNotCurrentError();
  }
}

/**
 * Resolves the dial target only when the learner belongs to the named school in
 * this tenant and the exact (learner, guardian, purpose) relationship is active
 * and covers `at`. Revoked, disputed, expired, narrowed-away or other-purpose
 * relationships resolve nothing. The number is returned to the service only; it
 * is never part of a response.
 */
export async function resolveVoiceDialTarget(
  prisma: VoicePrisma,
  target: VoiceRelationshipTarget,
  at: Date = new Date(),
): Promise<string> {
  const learner = await prisma.students.findFirst({
    where: {
      id: target.learnerRef,
      tenant_id: target.tenantId,
      organization_id: target.organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!learner) return refuse();

  const relationship = await prisma.comm_recipient_relationships.findFirst({
    where: {
      tenant_id: target.tenantId,
      learner_ref: target.learnerRef,
      person_ref: target.guardianRef,
      purpose: target.purpose,
      state: { in: ACTIVE_STATES },
      effective_from: { lte: at },
      OR: [{ effective_to: null }, { effective_to: { gt: at } }],
    },
    select: { id: true },
  });
  if (!relationship) return refuse();

  const guardian = await prisma.guardians.findFirst({
    where: { id: target.guardianRef, tenant_id: target.tenantId },
    select: { phone_primary: true },
  });
  const number = guardian?.phone_primary?.trim();
  if (!number) return refuse();
  return number;
}

function refuse(): never {
  // Rule 8: the denial is logged without learner, guardian or tenant identifiers.
  logger.warn('Denied voice dial target: no current relationship');
  throw voiceRelationshipNotCurrentError();
}
