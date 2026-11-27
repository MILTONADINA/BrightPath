import { ApiProperty } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  hasCapability,
  invitationDispatchVerdict,
} from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import type { AlumniEventOpsPorts } from './alumni-event-ops.ports';
import {
  type AlumniOecActor,
  type AlumniOecDeps,
  domainError,
  notFound,
  refuse,
  requestDigest,
} from './alumni-onboarding-events-contribution.helper';

/**
 * Feature 48 FR-008 / US-48.5: per-recipient event invitations.
 *
 * Publication queues one `QUEUED` row per server-derived recipient
 * (`queueEventInvitations`, called inside the publication transaction). A
 * dispatch drains at most `INVITATION_DISPATCH_BATCH` queued rows. For every
 * recipient, AT DISPATCH and never at queue time, the audience is re-derived
 * and communication consent is re-read; a recipient who withdrew consent (or
 * left the derived audience) is settled `DENIED` with ALUMNI.CONSENT.MISSING
 * and the `alumni_invitation_denied` signal. The publication row is never
 * written here and no fee or settlement fact is created.
 *
 * Delivery goes only through `ports.deliver` (sandbox adapter; no live keys).
 * The delivery identity is the invitation row id, so a retry after a lost
 * response reconciles the original delivery instead of creating a second one.
 * A row leaves `QUEUED` exactly once (compare-and-set on state) together with
 * its audit row; `DISPATCHED` is written only after the adapter answered SENT
 * and `FAILED` is its own state (delivery is never inferred).
 *
 * The dispatch intent is reserved in `idempotency_keys` (the platform's
 * durable cross-instance arbiter; the invitation table has no intent column
 * and this build adds no migration). A replayed intent with the same request
 * drains nothing again and answers the current projection; the same intent
 * with a different request is refused with ALUMNI.INTENT.REUSED.
 */

/** Spec "Rate limits": bounded batches of at most 100 recipients. */
export const INVITATION_DISPATCH_BATCH = 100;
/** Rows per insert when a publication queues its derived audience. */
const QUEUE_INSERT_CHUNK = 1_000;

const INTENT_KEY_PREFIX = 'alumni:event-invitation-dispatch';
const INTENT_METHOD = 'INTERNAL';
const INTENT_PATH = '/internal/alumni/event-invitation-dispatch';
/** Dispatch intents never expire: an expired intent is not proof of no effect. */
const INTENT_NEVER_EXPIRES = new Date('9999-12-31T00:00:00.000Z');

type InvitationState = 'QUEUED' | 'DISPATCHED' | 'DENIED' | 'FAILED';

/** Permitted minimum projection: counts only, never a recipient identifier. */
export class AlumniEventOpsInvitationDispatchResponseDto {
  @ApiProperty({ format: 'uuid' })
  publication_id!: string;

  @ApiProperty({ format: 'uuid' })
  event_id!: string;

  @ApiProperty({ minimum: 1 })
  event_version!: number;

  @ApiProperty({
    description: 'Invitations still waiting for a later dispatch',
    minimum: 0,
  })
  queued!: number;

  @ApiProperty({
    description: 'Invitations the delivery adapter accepted',
    minimum: 0,
  })
  dispatched!: number;

  @ApiProperty({
    description:
      'Invitations denied at dispatch (consent or audience no longer current)',
    minimum: 0,
  })
  denied!: number;

  @ApiProperty({
    description: 'Invitations whose delivery failed (never inferred sent)',
    minimum: 0,
  })
  failed!: number;

  @ApiProperty({
    description:
      'Registered refusal code of the denied invitations; null when none is denied',
    type: String,
    nullable: true,
    enum: [ErrorCode.ALUMNI_CONSENT_MISSING],
  })
  denial_code!: string | null;
}

interface PublicationRef {
  id: string;
  event_id: string;
  event_version: number;
}

/**
 * Queue one invitation per derived recipient inside the publication
 * transaction. Recipients come only from the server-derived audience.
 */
export async function queueEventInvitations(
  tx: Prisma.TransactionClient,
  scope: { tenant_id: string; organization_id: string },
  publicationId: string,
  recipientIds: readonly string[],
): Promise<number> {
  let queued = 0;
  for (let i = 0; i < recipientIds.length; i += QUEUE_INSERT_CHUNK) {
    const chunk = recipientIds.slice(i, i + QUEUE_INSERT_CHUNK);
    const created = await tx.alumni_event_invitations.createMany({
      data: chunk.map((recipient_profile_id) => ({
        ...scope,
        publication_id: publicationId,
        recipient_profile_id,
        state: 'QUEUED',
      })),
    });
    queued += created.count;
  }
  return queued;
}

async function projection(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  publication: PublicationRef,
): Promise<AlumniEventOpsInvitationDispatchResponseDto> {
  const where = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
    publication_id: publication.id,
  };
  const count = (state: InvitationState) =>
    deps.prisma.alumni_event_invitations.count({ where: { ...where, state } });
  const [queued, dispatched, denied, failed] = await Promise.all([
    count('QUEUED'),
    count('DISPATCHED'),
    count('DENIED'),
    count('FAILED'),
  ]);
  return {
    publication_id: publication.id,
    event_id: publication.event_id,
    event_version: publication.event_version,
    queued,
    dispatched,
    denied,
    failed,
    denial_code: denied > 0 ? ErrorCode.ALUMNI_CONSENT_MISSING : null,
  };
}

const intentKey = (actor: AlumniOecActor, intentId: string) =>
  `${INTENT_KEY_PREFIX}:${actor.tenantId}:${intentId}`;

/** True when this intent was already reserved for the same request. */
async function intentAlreadyReserved(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  intentId: string,
  digest: string,
): Promise<boolean> {
  const prior = await deps.prisma.idempotency_keys.findFirst({
    where: {
      key: intentKey(actor, intentId),
      tenant_id: actor.tenantId,
      method: INTENT_METHOD,
      path: INTENT_PATH,
    },
    select: { response: true },
  });
  if (!prior) return false;
  const stored = (prior.response ?? {}) as { requestDigest?: unknown };
  if (stored.requestDigest !== digest)
    throw domainError(ErrorCode.ALUMNI_INTENT_REUSED);
  return true;
}

/**
 * Reserve the intent. The primary key arbitrates concurrent duplicates: the
 * loser re-reads and either replays (same request) or is refused.
 * Returns true when this call owns the dispatch.
 */
async function reserveIntent(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  intentId: string,
  digest: string,
): Promise<boolean> {
  try {
    await deps.prisma.idempotency_keys.create({
      data: {
        key: intentKey(actor, intentId),
        method: INTENT_METHOD,
        path: INTENT_PATH,
        response: {
          __alumniEventInvitationDispatch: true,
          requestDigest: digest,
        },
        tenant_id: actor.tenantId,
        expires_at: INTENT_NEVER_EXPIRES,
      },
    });
    return true;
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    await intentAlreadyReserved(deps, actor, intentId, digest);
    return false;
  }
}

/** Proven no effect (the adapter refused before sending): the intent may be retried. */
async function releaseIntent(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  intentId: string,
) {
  await deps.prisma.idempotency_keys.deleteMany({
    where: {
      key: intentKey(actor, intentId),
      tenant_id: actor.tenantId,
      method: INTENT_METHOD,
      path: INTENT_PATH,
    },
  });
}

/**
 * Move one invitation out of QUEUED exactly once, with its audit row in the
 * same transaction. Returns false when another dispatcher settled it first.
 */
async function settle(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  publicationId: string,
  invitationId: string,
  next: {
    state: Exclude<InvitationState, 'QUEUED'>;
    consentReceiptId: string | null;
  },
  now: Date,
): Promise<boolean> {
  return deps.prisma.$transaction(async (tx) => {
    const moved = await tx.alumni_event_invitations.updateMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        publication_id: publicationId,
        id: invitationId,
        state: 'QUEUED',
      },
      data: {
        state: next.state,
        consent_receipt_id: next.consentReceiptId,
        decided_at: now,
        updated_at: now,
      },
    });
    if (moved.count !== 1) return false;
    const denied = next.state === 'DENIED';
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'UPDATE',
        resourceType: denied
          ? 'alumni.invitation.denied'
          : 'alumni.event.invitation.dispatched',
        resourceId: invitationId,
        schoolId: actor.organizationId,
        // Code, signal and state only: never the recipient's identifier.
        changes: denied
          ? {
              code: ErrorCode.ALUMNI_CONSENT_MISSING,
              signal: 'alumni_invitation_denied',
              publication_id: publicationId,
            }
          : { delivery_state: next.state, publication_id: publicationId },
      },
      { tx },
    );
    return true;
  });
}

const isProviderUnadmitted = (error: unknown) =>
  (error as { code?: string }).code === ErrorCode.ALUMNI_PROVIDER_UNADMITTED;

export async function dispatchEventInvitations(
  deps: AlumniOecDeps,
  ports: AlumniEventOpsPorts,
  actor: AlumniOecActor,
  eventId: string,
  body: { intent_id: string; publication_id: string },
  now: Date = new Date(),
): Promise<AlumniEventOpsInvitationDispatchResponseDto> {
  const operation = 'event.invitations.dispatch';
  // Stale or missing authority is refused before any domain read.
  if (!hasCapability(actor.capabilities, 'alumni.event.publish')) {
    await refuse(deps, actor, operation, {
      code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
    });
  }
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const publication = await deps.prisma.alumni_event_publications.findFirst({
    where: { ...scope, id: body.publication_id, event_id: eventId },
    select: {
      id: true,
      event_id: true,
      event_version: true,
      event_version_id: true,
      audience_rule_version_id: true,
      state: true,
    },
  });
  if (!publication) throw notFound();

  const digest = requestDigest({
    organization_id: actor.organizationId,
    event_id: eventId,
    publication_id: publication.id,
    dispatched_by: actor.userId,
  });
  if (await intentAlreadyReserved(deps, actor, body.intent_id, digest)) {
    return projection(deps, actor, publication);
  }

  // The publication must still be the current, admitted version of the event.
  if (publication.state !== 'PUBLISHED') {
    await refuse(deps, actor, operation, {
      code: ErrorCode.ALUMNI_VERSION_STALE,
    });
  }
  const version = await ports.eventVersion(
    actor.tenantId,
    actor.organizationId,
    eventId,
    publication.event_version,
  );
  if (
    !version ||
    version.id !== publication.event_version_id ||
    version.version !== publication.event_version ||
    version.audienceRuleVersionId !== publication.audience_rule_version_id
  ) {
    await refuse(deps, actor, operation, {
      code: ErrorCode.ALUMNI_VERSION_STALE,
    });
  }
  if (
    version!.providerSessionRef &&
    !ports.providerAdmitted(version!.providerSessionRef)
  ) {
    await refuse(deps, actor, operation, {
      code: ErrorCode.ALUMNI_PROVIDER_UNADMITTED,
    });
  }
  // Recipients are re-derived on the server; no client list or filter exists.
  const derived = await ports.deriveAudience(
    actor.tenantId,
    actor.organizationId,
    publication.audience_rule_version_id,
  );
  if (derived === null) {
    await refuse(deps, actor, operation, {
      code: ErrorCode.ALUMNI_EVENT_PUBLICATION_INVALID,
    });
  }
  const audience = new Set(derived!);

  if (!(await reserveIntent(deps, actor, body.intent_id, digest))) {
    return projection(deps, actor, publication);
  }

  const batch = await deps.prisma.alumni_event_invitations.findMany({
    where: { ...scope, publication_id: publication.id, state: 'QUEUED' },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: INVITATION_DISPATCH_BATCH,
    select: { id: true, recipient_profile_id: true },
  });

  let effects = 0;
  for (const invitation of batch) {
    // Consent is read now, per recipient; a queue-time answer is never reused.
    const consent = await ports.communicationConsent(
      actor.tenantId,
      actor.organizationId,
      invitation.recipient_profile_id,
    );
    const verdict = invitationDispatchVerdict({
      recipientInDerivedAudience: audience.has(invitation.recipient_profile_id),
      communicationConsentCurrent: consent !== null,
    });
    if (!verdict.ok) {
      if (
        await settle(
          deps,
          actor,
          publication.id,
          invitation.id,
          { state: 'DENIED', consentReceiptId: null },
          now,
        )
      )
        effects += 1;
      continue;
    }
    let outcome: 'SENT' | 'FAILED';
    try {
      outcome = await ports.deliver({
        kind: 'event_invitation',
        deliveryIdentity: invitation.id,
        recipientId: invitation.recipient_profile_id,
        contentRef: `alumni_event_publication:${publication.id}`,
      });
    } catch (error) {
      if (!isProviderUnadmitted(error)) throw error;
      // The adapter refused before sending. Denials already settled stay; the
      // intent is released only when this call changed nothing at all.
      if (effects === 0) await releaseIntent(deps, actor, body.intent_id);
      return refuse(deps, actor, operation, {
        code: ErrorCode.ALUMNI_PROVIDER_UNADMITTED,
      });
    }
    const state = outcome === 'SENT' ? 'DISPATCHED' : 'FAILED';
    if (
      await settle(
        deps,
        actor,
        publication.id,
        invitation.id,
        { state, consentReceiptId: consent!.receiptId },
        now,
      )
    )
      effects += 1;
  }
  return projection(deps, actor, publication);
}
