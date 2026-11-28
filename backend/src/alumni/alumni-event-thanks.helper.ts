import { ApiProperty } from '@nestjs/swagger';
import { ErrorCode } from '../common/errors/error-codes';
import {
  hasCapability,
  thanksComposeVerdict,
  thanksDispatchVerdict,
} from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import type { AlumniOecGrantResolver } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import type { AlumniEventOpsPorts } from './alumni-event-ops.ports';
import {
  type AlumniOecActor,
  type AlumniOecDeps,
  domainError,
  enforce,
  notFound,
  refuse,
  replayOrConflict,
} from './alumni-onboarding-events-contribution.helper';

/**
 * Feature 48 FR-014 / US-48.9: the replacement thank-you flow. The legacy
 * `POST /alumni/donations/:id/thank-you` stays guarded off; this is the only
 * path that composes or sends an event thank-you.
 *
 * Compose (`alumni.event.thanks.author`): the author names an approved
 * minimum-content template and the participant to thank. The server derives
 * eligibility: the participant must sit in the server-derived audience of the
 * event's current publication AND hold current communication consent, the
 * event must have an approved thank-you purpose, the channel must be that
 * purpose's approved channel and the content must be approved for it.
 * Registration, check-in and attendance facts are never read: none of them
 * grants messaging authority (FR-009, `permissionsFromParticipation`).
 *
 * Dispatch (`alumni.event.thanks.dispatch`): a different principal from the
 * author (no separation-of-duties exception policy exists). Author authority,
 * recipient derivation, purpose approval and channel, content approval and
 * consent are all re-read at dispatch; any change before effect denies the
 * stale dispatch. One dispatch row per thank-you (unique `thanks_id`) owns the
 * delivery identity, so a retry reconciles the original delivery instead of
 * creating a second one. A dispatch row bound to another dispatcher denies a
 * substituted dispatcher. Delivery goes only through `ports.deliver` (sandbox
 * adapter); SENT is written only after the adapter answers SENT, FAILED is its
 * own state and a refused or indeterminate delivery stays PENDING.
 */

/**
 * Approved minimum content for the thank-you purpose (content contract owned
 * by the communications features 09/47). Not part of AlumniEventOpsPorts in
 * this build; the only implementation shipped is unconfigured (deny).
 */
export interface AlumniEventThanksContentPorts {
  approvedThanksContent(
    tenantId: string,
    organizationId: string,
    eventId: string,
    purposeApprovalId: string,
    contentRef: string,
  ): Promise<boolean>;
}

export const UNCONFIGURED_THANKS_CONTENT_PORTS: AlumniEventThanksContentPorts =
  {
    approvedThanksContent: () => Promise.resolve(false),
  };

export interface AlumniEventThanksPorts {
  events: AlumniEventOpsPorts;
  content: AlumniEventThanksContentPorts;
  grants: AlumniOecGrantResolver;
}

type DeliveryState = 'PENDING' | 'SENT' | 'FAILED';

/** Minimum projection of a composed thank-you: never the recipient's id. */
export class AlumniEventThanksComposeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  event_id!: string;

  @ApiProperty({ description: 'Approved minimum-content template reference' })
  content_ref!: string;

  @ApiProperty({ description: 'Approved channel of the thank-you purpose' })
  channel!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Purpose approval the content was composed under',
  })
  purpose_approval_id!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: Date;
}

/** Dispatch projection: delivery identity and state only, never the recipient. */
export class AlumniEventThanksDispatchResponseDto {
  @ApiProperty({ format: 'uuid' })
  thanks_id!: string;

  @ApiProperty({ format: 'uuid' })
  dispatch_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Stable delivery identity reused by every retry',
  })
  delivery_identity!: string;

  @ApiProperty({
    enum: ['PENDING', 'SENT', 'FAILED'],
    description:
      'SENT only after the delivery adapter answered SENT; PENDING is reconciled by a retry',
  })
  delivery_state!: DeliveryState;
}

interface ThanksRow {
  id: string;
  event_id: string;
  author_id: string;
  recipient_profile_id: string;
  purpose_approval_id: string;
  content_ref: string;
  channel: string;
  intent_id: string;
  created_at: Date;
}

interface DispatchRow {
  id: string;
  thanks_id: string;
  dispatcher_id: string;
  delivery_identity: string;
  delivery_state: string;
  intent_id: string;
}

const COMPOSE = 'event.thanks.compose';
const DISPATCH = 'event.thanks.dispatch';

const isUniqueViolation = (error: unknown) =>
  (error as { code?: string }).code === 'P2002';
const isProviderUnadmitted = (error: unknown) =>
  (error as { code?: string }).code === ErrorCode.ALUMNI_PROVIDER_UNADMITTED;

const scopeOf = (actor: AlumniOecActor) => ({
  tenant_id: actor.tenantId,
  organization_id: actor.organizationId,
});

const composeProjection = (
  row: ThanksRow,
): AlumniEventThanksComposeResponseDto => ({
  id: row.id,
  event_id: row.event_id,
  content_ref: row.content_ref,
  channel: row.channel,
  purpose_approval_id: row.purpose_approval_id,
  created_at: row.created_at,
});

const dispatchProjection = (
  row: DispatchRow,
): AlumniEventThanksDispatchResponseDto => ({
  thanks_id: row.thanks_id,
  dispatch_id: row.id,
  delivery_identity: row.delivery_identity,
  delivery_state: row.delivery_state as DeliveryState,
});

/** The event's current publication in this leaf school (highest published version). */
async function currentPublication(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  eventId: string,
) {
  return deps.prisma.alumni_event_publications.findFirst({
    where: { ...scopeOf(actor), event_id: eventId, state: 'PUBLISHED' },
    orderBy: [{ event_version: 'desc' }],
    select: { id: true, audience_rule_version_id: true },
  });
}

/**
 * Server-derived eligibility of one participant for a thank-you: inside the
 * current publication's derived audience. Null when it cannot be derived.
 */
async function derivedRecipient(
  deps: AlumniOecDeps,
  ports: AlumniEventThanksPorts,
  actor: AlumniOecActor,
  eventId: string,
  participantId: string,
): Promise<string | null> {
  const publication = await currentPublication(deps, actor, eventId);
  if (!publication) return null;
  const audience = await ports.events.deriveAudience(
    actor.tenantId,
    actor.organizationId,
    publication.audience_rule_version_id,
  );
  return audience?.includes(participantId) ? participantId : null;
}

const THANKS_SELECT = {
  id: true,
  event_id: true,
  author_id: true,
  recipient_profile_id: true,
  purpose_approval_id: true,
  content_ref: true,
  channel: true,
  intent_id: true,
  created_at: true,
} as const;

async function replayCompose(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  eventId: string,
  body: {
    intent_id: string;
    recipient_participant_id: string;
    content_ref: string;
    channel?: string;
  },
): Promise<ThanksRow | null> {
  const existing: ThanksRow | null =
    await deps.prisma.alumni_event_thanks.findFirst({
      where: { ...scopeOf(actor), intent_id: body.intent_id },
      select: THANKS_SELECT,
    });
  return replayOrConflict(
    existing,
    (row) =>
      row.event_id === eventId &&
      row.author_id === actor.userId &&
      row.recipient_profile_id === body.recipient_participant_id &&
      row.content_ref === body.content_ref &&
      (body.channel === undefined || row.channel === body.channel),
  );
}

export async function composeEventThanks(
  deps: AlumniOecDeps,
  ports: AlumniEventThanksPorts,
  actor: AlumniOecActor,
  eventId: string,
  body: {
    intent_id: string;
    recipient_participant_id: string;
    content_ref: string;
    channel?: string;
  },
): Promise<AlumniEventThanksComposeResponseDto> {
  // Missing or stale authority is refused before any domain read.
  if (!hasCapability(actor.capabilities, 'alumni.event.thanks.author')) {
    await refuse(deps, actor, COMPOSE, {
      code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
    });
  }
  const replay = await replayCompose(deps, actor, eventId, body);
  if (replay) return composeProjection(replay);

  if (!(await currentPublication(deps, actor, eventId))) throw notFound();

  const purpose = await ports.events.thanksPurposeApproval(
    actor.tenantId,
    actor.organizationId,
    eventId,
  );
  if (
    !purpose ||
    (body.channel !== undefined && body.channel !== purpose.channel)
  ) {
    await refuse(deps, actor, COMPOSE, {
      code: ErrorCode.ALUMNI_CONSENT_MISSING,
      signal: 'purpose_grant_missing',
    });
  }
  const contentApproved = await ports.content.approvedThanksContent(
    actor.tenantId,
    actor.organizationId,
    eventId,
    purpose!.id,
    body.content_ref,
  );
  if (!contentApproved) {
    await refuse(deps, actor, COMPOSE, {
      code: ErrorCode.ALUMNI_FIELD_NOT_PERMITTED,
    });
  }

  const recipient = await derivedRecipient(
    deps,
    ports,
    actor,
    eventId,
    body.recipient_participant_id,
  );
  const consent = recipient
    ? await ports.events.communicationConsent(
        actor.tenantId,
        actor.organizationId,
        recipient,
      )
    : null;
  await enforce(
    deps,
    actor,
    COMPOSE,
    thanksComposeVerdict({
      authorCapabilities: actor.capabilities,
      recipientEligible: recipient !== null && consent !== null,
    }),
  );

  try {
    const row = await deps.prisma.$transaction(async (tx) => {
      const created: ThanksRow = await tx.alumni_event_thanks.create({
        data: {
          ...scopeOf(actor),
          event_id: eventId,
          author_id: actor.userId,
          recipient_profile_id: recipient!,
          purpose_approval_id: purpose!.id,
          content_ref: body.content_ref,
          channel: purpose!.channel,
          intent_id: body.intent_id,
        },
        select: THANKS_SELECT,
      });
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.userId,
          action: 'CREATE',
          resourceType: 'alumni.event.thanks.composed',
          resourceId: created.id,
          schoolId: actor.organizationId,
          // References only: never the recipient's identifier.
          changes: {
            event_id: eventId,
            purpose_approval_id: purpose!.id,
            content_ref: body.content_ref,
          },
        },
        { tx },
      );
      return created;
    });
    return composeProjection(row);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // A concurrent duplicate won the intent key: replay it or refuse reuse.
    const winner = await replayCompose(deps, actor, eventId, body);
    if (!winner) throw domainError(ErrorCode.ALUMNI_INTENT_REUSED);
    return composeProjection(winner);
  }
}

const DISPATCH_SELECT = {
  id: true,
  thanks_id: true,
  dispatcher_id: true,
  delivery_identity: true,
  delivery_state: true,
  intent_id: true,
} as const;

async function findDispatch(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  thanksId: string,
) {
  const row: DispatchRow | null =
    await deps.prisma.alumni_event_thanks_dispatches.findFirst({
      where: { ...scopeOf(actor), thanks_id: thanksId },
      select: DISPATCH_SELECT,
    });
  return row;
}

/** Every fact the stale-dispatch rule names, re-read now (never reused). */
async function freshDispatchChecks(
  deps: AlumniOecDeps,
  ports: AlumniEventThanksPorts,
  actor: AlumniOecActor,
  thanks: ThanksRow,
): Promise<void> {
  const authorCaps = await ports.grants.capabilitiesFor({
    tenantId: actor.tenantId,
    organizationId: actor.organizationId,
    userId: thanks.author_id,
  });
  const purpose = await ports.events.thanksPurposeApproval(
    actor.tenantId,
    actor.organizationId,
    thanks.event_id,
  );
  // A changed channel is a changed purpose contract.
  const currentPurposeApprovalId =
    purpose && purpose.channel === thanks.channel ? purpose.id : null;
  const recipient = await derivedRecipient(
    deps,
    ports,
    actor,
    thanks.event_id,
    thanks.recipient_profile_id,
  );
  const consent = recipient
    ? await ports.events.communicationConsent(
        actor.tenantId,
        actor.organizationId,
        recipient,
      )
    : null;
  await enforce(
    deps,
    actor,
    DISPATCH,
    thanksDispatchVerdict({
      dispatcherCapabilities: actor.capabilities,
      dispatcherId: actor.userId,
      authorId: thanks.author_id,
      authorStillAuthorized: hasCapability(
        authorCaps,
        'alumni.event.thanks.author',
      ),
      composedRecipientId: thanks.recipient_profile_id,
      derivedRecipientId: recipient,
      composedPurposeApprovalId: thanks.purpose_approval_id,
      currentPurposeApprovalId,
      consentCurrent: consent !== null,
    }),
  );
  const contentApproved = await ports.content.approvedThanksContent(
    actor.tenantId,
    actor.organizationId,
    thanks.event_id,
    thanks.purpose_approval_id,
    thanks.content_ref,
  );
  if (!contentApproved)
    await refuse(deps, actor, DISPATCH, {
      code: ErrorCode.ALUMNI_VERSION_STALE,
    });
}

/** Reserve the one dispatch row (delivery identity) for this thank-you. */
async function reserveDispatch(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  thanks: ThanksRow,
  intentId: string,
): Promise<DispatchRow> {
  try {
    return await deps.prisma.$transaction(async (tx) => {
      const created: DispatchRow =
        await tx.alumni_event_thanks_dispatches.create({
          data: {
            ...scopeOf(actor),
            thanks_id: thanks.id,
            dispatcher_id: actor.userId,
            intent_id: intentId,
          },
          select: DISPATCH_SELECT,
        });
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.userId,
          action: 'CREATE',
          resourceType: 'alumni.event.thanks.dispatch.reserved',
          resourceId: created.id,
          schoolId: actor.organizationId,
          changes: {
            thanks_id: thanks.id,
            delivery_identity: created.delivery_identity,
          },
        },
        { tx },
      );
      return created;
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // Lost the race on thanks_id or on the intent key.
    const winner = await findDispatch(deps, actor, thanks.id);
    if (!winner) throw domainError(ErrorCode.ALUMNI_INTENT_REUSED);
    if (winner.dispatcher_id !== actor.userId) {
      return refuse(deps, actor, DISPATCH, {
        code: ErrorCode.ALUMNI_VERSION_STALE,
      });
    }
    return winner;
  }
}

/** Settle PENDING/FAILED exactly once per delivery answer, audit in the same transaction. */
async function settleDispatch(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  dispatch: DispatchRow,
  state: 'SENT' | 'FAILED',
  now: Date,
): Promise<DispatchRow> {
  const moved = await deps.prisma.$transaction(async (tx) => {
    const result = await tx.alumni_event_thanks_dispatches.updateMany({
      where: {
        ...scopeOf(actor),
        id: dispatch.id,
        dispatcher_id: actor.userId,
        delivery_state: { in: ['PENDING', 'FAILED'] },
      },
      data: { delivery_state: state, updated_at: now },
    });
    if (result.count !== 1) return false;
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'UPDATE',
        resourceType: 'alumni.event.thanks.dispatched',
        resourceId: dispatch.id,
        schoolId: actor.organizationId,
        changes: {
          thanks_id: dispatch.thanks_id,
          delivery_identity: dispatch.delivery_identity,
          delivery_state: state,
        },
      },
      { tx },
    );
    return true;
  });
  if (moved) return { ...dispatch, delivery_state: state };
  // Another attempt settled it first (it may have been SENT): answer the committed state.
  return (await findDispatch(deps, actor, dispatch.thanks_id)) ?? dispatch;
}

export async function dispatchEventThanks(
  deps: AlumniOecDeps,
  ports: AlumniEventThanksPorts,
  actor: AlumniOecActor,
  eventId: string,
  thanksId: string,
  body: { intent_id: string },
  now: Date = new Date(),
): Promise<AlumniEventThanksDispatchResponseDto> {
  if (!hasCapability(actor.capabilities, 'alumni.event.thanks.dispatch')) {
    await refuse(deps, actor, DISPATCH, {
      code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
    });
  }
  const thanks: ThanksRow | null =
    await deps.prisma.alumni_event_thanks.findFirst({
      where: { ...scopeOf(actor), id: thanksId, event_id: eventId },
      select: THANKS_SELECT,
    });
  if (!thanks) throw notFound();

  // An intent already used for another thank-you is never re-pointed.
  const byIntent: DispatchRow | null =
    await deps.prisma.alumni_event_thanks_dispatches.findFirst({
      where: { ...scopeOf(actor), intent_id: body.intent_id },
      select: DISPATCH_SELECT,
    });
  if (
    byIntent &&
    (byIntent.thanks_id !== thanks.id ||
      byIntent.dispatcher_id !== actor.userId)
  ) {
    throw domainError(ErrorCode.ALUMNI_INTENT_REUSED);
  }

  let dispatch = await findDispatch(deps, actor, thanks.id);
  if (dispatch && dispatch.dispatcher_id !== actor.userId) {
    // The dispatcher changed before effect: the substitute's dispatch is stale.
    await refuse(deps, actor, DISPATCH, {
      code: ErrorCode.ALUMNI_VERSION_STALE,
    });
  }
  // One thank-you is sent once; a replay or late retry answers the committed fact.
  if (dispatch?.delivery_state === 'SENT') return dispatchProjection(dispatch);

  await freshDispatchChecks(deps, ports, actor, thanks);
  dispatch ??= await reserveDispatch(deps, actor, thanks, body.intent_id);
  if (dispatch.delivery_state === 'SENT') return dispatchProjection(dispatch);

  let outcome: 'SENT' | 'FAILED';
  try {
    outcome = await ports.events.deliver({
      kind: 'thanks',
      // The row's identity: every retry reconciles the original delivery.
      deliveryIdentity: dispatch.delivery_identity,
      recipientId: thanks.recipient_profile_id,
      contentRef: `alumni_event_thanks:${thanks.id}:${thanks.content_ref}`,
    });
  } catch (error) {
    // Refused before sending: the row stays PENDING (no effect, never inferred).
    if (isProviderUnadmitted(error)) {
      return refuse(deps, actor, DISPATCH, {
        code: ErrorCode.ALUMNI_PROVIDER_UNADMITTED,
      });
    }
    // Indeterminate: stays PENDING; a retry reconciles the same delivery identity.
    throw error;
  }
  return dispatchProjection(
    await settleDispatch(deps, actor, dispatch, outcome, now),
  );
}
