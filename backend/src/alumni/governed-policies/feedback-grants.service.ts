import { BadRequestException } from '@nestjs/common';
import type { Prisma, alumni_event_feedback_grants } from '@prisma/client';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import {
  admitted,
  appendReceipt,
  deny,
  scopeOf,
  unavailable,
} from './governed-policy-helper';
import { requireParticipant } from './feedback-participant-helper';
import { readCurrentGrant, streamOf } from './feedback-read-helper';
import type {
  FeedbackChoice,
  PolicyActor,
  PolicyDeps,
} from './governed-policy.ports';

export class AlumniFeedbackGrantsService {
  constructor(private readonly deps: PolicyDeps) {}

  async choose(actor: PolicyActor, input: FeedbackChoice, now = new Date()) {
    await admitted(this.deps, actor, 'alumni.event.feedback.grant.change');
    await requireParticipant(
      this.deps,
      actor,
      input.eventId,
      input.participantId,
    );
    if (!input.audience.trim())
      unavailable('ALUMNI_FEEDBACK_AUDIENCE_REQUIRED');
    const scope = scopeOf(actor);
    return appendReceipt(
      this.deps,
      actor,
      {
        ...input,
        stream: streamOf(input.eventId, input.participantId),
        operation: input.granted ? 'FEEDBACK_GRANT' : 'FEEDBACK_WITHDRAW',
        subjectId: actor.userId,
        payload: {
          eventId: input.eventId,
          participantId: input.participantId,
          purpose: 'EVENT_FEEDBACK',
          audience: input.audience,
        },
      },
      async (tx, previous) => {
        if (!input.granted) {
          if (!previous || previous.operation !== 'FEEDBACK_GRANT')
            unavailable('ALUMNI_FEEDBACK_GRANT_MISSING');
          const grant = await tx.alumni_event_feedback_grants.findFirst({
            where: {
              ...scope,
              id: previous.target_id ?? '',
              event_id: input.eventId,
              participant_id: input.participantId,
              purpose: 'EVENT_FEEDBACK',
              audience: input.audience,
            },
          });
          if (!grant) unavailable('ALUMNI_FEEDBACK_GRANT_MISSING');
          // Withdrawal is a receipt, never an UPDATE of a grant or a response.
          return grant.id;
        }
        if (previous)
          unavailable(
            'ALUMNI_FEEDBACK_REGRANT_NOT_AVAILABLE',
            'A new grant would require changing an existing open legacy grant; it is not available',
          );
        const legacy = await tx.alumni_event_feedback_grants.findFirst({
          where: {
            ...scope,
            event_id: input.eventId,
            participant_id: input.participantId,
            purpose: 'EVENT_FEEDBACK',
          },
        });
        if (legacy)
          unavailable('ALUMNI_FEEDBACK_LEGACY_RECONCILIATION_REQUIRED');
        const grant = await tx.alumni_event_feedback_grants.create({
          data: {
            ...scope,
            event_id: input.eventId,
            participant_id: input.participantId,
            purpose: 'EVENT_FEEDBACK',
            audience: input.audience,
            granted_at: now,
          },
        });
        return grant.id;
      },
    );
  }

  currentGrant(
    actor: PolicyActor,
    input: { eventId: string; participantId: string },
    now = new Date(),
  ) {
    return readCurrentGrant(this.deps, actor, input, now);
  }

  /** The same lock covers the final grant read AND response write in the supplied callback. */
  async withCurrentGrant<T>(
    actor: PolicyActor,
    input: { eventId: string; participantId: string; audience?: string },
    work: (
      tx: Prisma.TransactionClient,
      grant: alumni_event_feedback_grants,
    ) => Promise<T>,
    now = new Date(),
    refuseMissing: () => Promise<never> = () =>
      deny(this.deps, actor, 'ALUMNI_FEEDBACK_GRANT_MISSING'),
  ) {
    await admitted(this.deps, actor, 'alumni.event.feedback.grant.use');
    await requireParticipant(
      this.deps,
      actor,
      input.eventId,
      input.participantId,
    );
    const stream = streamOf(input.eventId, input.participantId);
    return withNaturalKeyLock(
      this.deps.prisma,
      'alumni-policy',
      [actor.tenantId, actor.organizationId, stream],
      async (tx) => {
        const latest = await tx.alumni_governed_policy_receipts.findFirst({
          where: { ...scopeOf(actor), stream },
          orderBy: { version_no: 'desc' },
        });
        if (
          !latest ||
          latest.operation !== 'FEEDBACK_GRANT' ||
          latest.created_at > now
        )
          unavailable('ALUMNI_FEEDBACK_GRANT_MISSING');
        const grant = await tx.alumni_event_feedback_grants.findFirst({
          where: {
            ...scopeOf(actor),
            id: latest.target_id ?? '',
            event_id: input.eventId,
            participant_id: input.participantId,
            purpose: 'EVENT_FEEDBACK',
            ...(input.audience === undefined
              ? {}
              : { audience: input.audience }),
            granted_at: { lte: now },
            withdrawn_at: null,
          },
        });
        if (!grant) unavailable('ALUMNI_FEEDBACK_GRANT_MISSING');
        return work(tx, grant);
      },
    ).catch((error: unknown) => {
      // Record denials after releasing the lock, including with a one-connection pool.
      if (error instanceof BadRequestException) {
        const response = error.getResponse();
        if (
          typeof response === 'object' &&
          'code' in response &&
          response.code === 'ALUMNI_FEEDBACK_GRANT_MISSING'
        )
          return refuseMissing();
      }
      throw error;
    });
  }
}
