import type { Prisma } from '@prisma/client';
import { ACTIVE_STATES } from '../recipient-link-rules.helper';
import {
  OUTBOX_AUDIENCE_LIMIT,
  OUTBOX_AUDIENCE_TOO_LARGE,
} from './comm-outbox-rules.helper';
import { UnprocessableEntityException } from '@nestjs/common';
import { summarizeAudienceMaterialization } from '../announcement-versions/announcement-version-content.helper';
import type { DispatchContext } from './comm-dispatch-context.helper';
import { refuseDispatch } from './comm-dispatch-context.helper';
import { findBlockedRecipientIds } from '../user-block-rules.helper';
import { findCurrentPreference } from '../comm-preference-rules.helper';
import type { CommOutboxAudienceDto } from '../dto/comm-outbox.dto';

/** One recipient the server derived: one person, through one current relationship. */
export interface DispatchRecipient {
  principalId: string;
  relationshipId: string;
}

/** The audience a dispatch materialised: estimate, exclusions and committed recipients. */
export interface DispatchRecipients {
  estimated: number;
  excluded: number;
  recipients: DispatchRecipient[];
  /** Why the excluded members get nothing, as counts only: no person is named. */
  reasons: DispatchExclusions;
}

export interface DispatchExclusions {
  link_not_current: number;
  no_account: number;
  no_sms_consent: number;
  not_in_conversation: number;
  blocked: number;
  opted_out: number;
  same_person: number;
}

export type DispatchAudience = CommOutboxAudienceDto;

export type DispatchAudienceClient = Pick<
  Prisma.TransactionClient,
  | 'comm_recipient_relationships'
  | 'audit_logs'
  | 'students'
  | 'comm_dispatch_audiences'
  | 'comm_dispatch_audience_members'
  | 'guardians'
  | 'conversation_participants'
  | 'comm_user_blocks'
  | 'comm_preferences'
>;

/**
 * Only the published version in force may be dispatched to: a row that was never
 * published, or that a later publication of this school supersedes, is refused
 * exactly like an unknown audience.
 */
async function assertAudienceInForce(
  tx: DispatchAudienceClient,
  tenantId: string,
  organizationId: string,
  definition: DispatchContext['audience'],
): Promise<void> {
  if (definition.published_by === null) refuseDispatch();
  const successor = await tx.comm_dispatch_audiences.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      supersedes_audience_id: definition.id,
    },
    select: { id: true },
  });
  if (successor && successor.id !== definition.id) refuseDispatch();
}

/**
 * features/feature-09 FR-023 + FR-015 (BP-COMMS-PROVIDER-CHANNEL-001). Derives the
 * recipients of a dispatch only from relationships established for its purpose and
 * current now. A caller never names recipients. One person of several learners is one
 * recipient; a learner with no current relationship is excluded, and an exclusion makes
 * the materialisation PARTIAL.
 */
export async function resolveDispatchAudience(
  tx: DispatchAudienceClient,
  tenantId: string,
  organizationId: string,
  definition: DispatchContext['audience'],
  now: Date,
): Promise<DispatchRecipients> {
  await assertAudienceInForce(tx, tenantId, organizationId, definition);
  const members = await tx.comm_dispatch_audience_members.findMany({
    where: {
      audience_id: definition.id,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { recipient_relationship_id: true },
    take: OUTBOX_AUDIENCE_LIMIT + 1,
  });
  if (members.length > OUTBOX_AUDIENCE_LIMIT) refuseDispatch();
  const links = await tx.comm_recipient_relationships.findMany({
    where: {
      id: { in: members.map((m) => m.recipient_relationship_id) },
      tenant_id: tenantId,
      purpose: definition.purpose,
      state: { in: ACTIVE_STATES },
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gt: now } }],
    },
    select: { id: true, person_ref: true, learner_ref: true },
    orderBy: { id: 'asc' },
    take: OUTBOX_AUDIENCE_LIMIT + 1,
  });
  if (links.length > OUTBOX_AUDIENCE_LIMIT) {
    throw new UnprocessableEntityException(OUTBOX_AUDIENCE_TOO_LARGE);
  }
  const byPerson = new Map<string, string>();
  const reasons: DispatchExclusions = {
    link_not_current: members.length - links.length,
    no_account: 0,
    no_sms_consent: 0,
    not_in_conversation: 0,
    blocked: 0,
    opted_out: 0,
    same_person: 0,
  };
  for (const link of links) {
    const learner = await tx.students.findFirst({
      where: {
        id: link.learner_ref,
        tenant_id: tenantId,
        organization_id: organizationId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!learner) refuseDispatch();
    const guardian = await tx.guardians.findFirst({
      where: { id: link.person_ref, tenant_id: tenantId },
      select: { user_id: true, sms_opt_in: true },
    });
    if (!guardian?.user_id) {
      reasons.no_account += 1;
      continue;
    }
    if (!guardian.sms_opt_in) {
      reasons.no_sms_consent += 1;
      continue;
    }
    const participant = await tx.conversation_participants.findFirst({
      where: {
        tenant_id: tenantId,
        conversation_id: definition.conversation_id,
        user_id: guardian.user_id,
        left_at: null,
      },
      select: { id: true },
    });
    if (!participant) {
      reasons.not_in_conversation += 1;
      continue;
    }
    const blocked = await findBlockedRecipientIds(
      tx,
      tenantId,
      definition.sender_principal_id,
      [guardian.user_id],
    );
    if (blocked.has(guardian.user_id)) {
      reasons.blocked += 1;
      continue;
    }
    const preference = await findCurrentPreference(
      tx,
      tenantId,
      link.person_ref,
      definition.purpose,
      'sms',
      now,
    );
    if (preference?.state === 'opted_out') {
      reasons.opted_out += 1;
      continue;
    }
    if (byPerson.has(guardian.user_id)) reasons.same_person += 1;
    else byPerson.set(guardian.user_id, link.id);
  }
  return {
    estimated: members.length,
    excluded: members.length - byPerson.size,
    reasons,
    recipients: [...byPerson.entries()].map(
      ([principalId, relationshipId]) => ({
        principalId,
        relationshipId,
      }),
    ),
  };
}

/**
 * The audience figures recorded with the acceptance, read back when a replay returns
 * the same message. Absent figures are never reported as a complete audience.
 */
export async function recordedDispatchAudience(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  tenantId: string,
  organizationId: string,
  actorId: string,
  intentId: string,
  committed: number,
): Promise<DispatchAudience> {
  const acceptance = await tx.audit_logs.findFirst({
    where: {
      tenant_id: tenantId,
      user_id: actorId,
      changes: { path: ['organization_id'], equals: organizationId },
      resource_type: 'comm_message_dispatch',
      resource_id: intentId,
    },
    select: { changes: true },
  });
  const changes = (acceptance?.changes ?? {}) as Record<string, unknown>;
  const estimated = changes.estimated_learners;
  const excluded = changes.excluded_learners;
  if (typeof estimated === 'number' && typeof excluded === 'number') {
    return summarizeAudienceMaterialization({
      estimated,
      committed,
      excluded,
      materialization_complete: excluded === 0,
    });
  }
  return { estimated: null, committed, excluded: 0, status: 'PARTIAL' };
}
