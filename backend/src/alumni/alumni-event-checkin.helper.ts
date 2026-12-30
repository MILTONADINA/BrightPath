import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  checkInVerdict,
  hasCapability,
  permissionsFromParticipation,
} from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import type { AlumniEventOpsPorts } from './alumni-event-ops.ports';
import {
  type AlumniOecActor,
  type AlumniOecDeps,
  domainError,
  enforce,
  refuse,
  replayOrConflict,
} from './alumni-onboarding-events-contribution.helper';

/**
 * Feature 48 FR-010 / FR-009 / US-48.6: attributable check-in evidence.
 *
 * A check-in is EVIDENCE only (time, event version, event, participant and
 * the operator who recorded it). It never decides attendance (FR-011 is a
 * separate decision by a separate capability) and never creates or implies a
 * media, feedback or messaging permission (FR-009): this module writes only
 * `alumni_event_ops_check_ins` and its audit row, never a consent or grant row.
 *
 * Evidence is append-only. A correction is a NEW row whose `corrects_id`
 * links the item it supersedes; the original stays readable. Only the chain
 * head (the item no correction points at) may be corrected, so two racing
 * corrections cannot fork the chain. Every attendance decision that rests on
 * a superseded item is thereby marked for reassessment: the attendance
 * helper refuses to decide from a non-head item, and the correction answers
 * how many dependent decisions now require reassessment.
 *
 * Idempotency: `intent_id` is unique per tenant. The same intent with the
 * same request answers the one retained item; the same intent for another
 * event, participant, operator or instant is refused (ALUMNI.INTENT.REUSED).
 * A revoked operator (capability no longer held) is refused before replay.
 * Refusals are audited by code only, never with the participant identifier.
 */

/** Bound on a correction chain walk (a chain longer than this is refused). */
export const CHECK_IN_CHAIN_LIMIT = 50;

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

export class AlumniEventOpsDisclosurePermissionsDto {
  @ApiProperty({
    enum: [false],
    description: 'Participation never grants media publication',
  })
  media!: false;

  @ApiProperty({
    enum: [false],
    description: 'Participation never grants feedback collection',
  })
  feedback!: false;

  @ApiProperty({
    enum: [false],
    description: 'Participation never grants messaging',
  })
  messaging!: false;
}

/** Permitted minimum projection: no participant identifier is echoed. */
export class AlumniEventOpsCheckInResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  event_id!: string;

  @ApiProperty({ minimum: 1 })
  event_version!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  occurred_at!: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Evidence item this one corrects',
  })
  corrects_id!: string | null;

  @ApiProperty({
    minimum: 0,
    description: 'Dependent attendance decisions now requiring reassessment',
  })
  reassessment_required!: number;

  @ApiProperty({ type: AlumniEventOpsDisclosurePermissionsDto })
  derived_permissions!: AlumniEventOpsDisclosurePermissionsDto;
}

type CheckInRow = {
  id: string;
  event_id: string;
  event_version: number;
  participant_id: string;
  actor_or_device: string;
  occurred_at: Date;
  corrects_id: string | null;
  correction_reason: string | null;
};

const scopeOf = (actor: AlumniOecActor) => ({
  tenant_id: actor.tenantId,
  organization_id: actor.organizationId,
});

const sameInstant = (row: Date, iso: string) =>
  row.getTime() === new Date(iso).getTime();

const isUniqueViolation = (error: unknown) =>
  (error as { code?: string })?.code === 'P2002';

export function checkInProjection(
  row: CheckInRow,
  reassessmentRequired = 0,
): AlumniEventOpsCheckInResponseDto {
  return {
    id: row.id,
    event_id: row.event_id,
    event_version: row.event_version,
    occurred_at: row.occurred_at.toISOString(),
    corrects_id: row.corrects_id,
    reassessment_required: reassessmentRequired,
    derived_permissions: permissionsFromParticipation(),
  };
}

/** A revoked or never-granted operator is refused (audited) before any read. */
export async function requireCapability(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  operation: string,
  capability: AlumniOecCapability,
): Promise<void> {
  if (!hasCapability(actor.capabilities, capability)) {
    await refuse(deps, actor, operation, {
      code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
    });
  }
}

/**
 * The participant is a live (not cancelled) registration of this exact event,
 * in the actor's tenant, for an event organised in the actor's leaf school.
 * Registration is read only as admission to check in; it is never evidence.
 */
export async function participantRegistered(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  eventId: string,
  participantId: string,
): Promise<boolean> {
  const registration = await deps.prisma.alumni_event_registrations.findFirst({
    where: {
      id: participantId,
      event_id: eventId,
      tenant_id: actor.tenantId,
      OR: [
        { attendance_status: null },
        { attendance_status: { not: 'cancelled' } },
      ],
      alumni_events: {
        is: {
          tenant_id: actor.tenantId,
          users: {
            is: {
              staff: {
                is: { organization_id: actor.organizationId, deleted_at: null },
              },
            },
          },
        },
      },
    },
    select: { id: true },
  });
  return !!registration;
}

/** Ids of the item and every item it (transitively) corrects, head first. */
export async function correctionChain(
  client: Pick<Prisma.TransactionClient, 'alumni_event_ops_check_ins'>,
  actor: AlumniOecActor,
  eventId: string,
  headId: string,
): Promise<string[]> {
  const ids: string[] = [];
  let cursor: string | null = headId;
  while (cursor) {
    if (ids.length >= CHECK_IN_CHAIN_LIMIT || ids.includes(cursor)) {
      throw domainError(ErrorCode.ALUMNI_VERSION_STALE);
    }
    ids.push(cursor);
    const row: { corrects_id: string | null } | null =
      await client.alumni_event_ops_check_ins.findFirst({
        where: { ...scopeOf(actor), event_id: eventId, id: cursor },
        select: { corrects_id: true },
      });
    cursor = row?.corrects_id ?? null;
  }
  return ids;
}

/** True when a correction already supersedes this item (it is not the head). */
export async function isSuperseded(
  client: Pick<Prisma.TransactionClient, 'alumni_event_ops_check_ins'>,
  actor: AlumniOecActor,
  eventId: string,
  checkInId: string,
): Promise<boolean> {
  const successor = await client.alumni_event_ops_check_ins.findFirst({
    where: { ...scopeOf(actor), event_id: eventId, corrects_id: checkInId },
    select: { id: true },
  });
  return !!successor;
}

async function priorByIntent(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  intentId: string,
) {
  return deps.prisma.alumni_event_ops_check_ins.findFirst({
    where: { ...scopeOf(actor), intent_id: intentId },
  });
}

export async function recordCheckIn(
  deps: AlumniOecDeps,
  ports: AlumniEventOpsPorts,
  actor: AlumniOecActor,
  eventId: string,
  body: {
    intent_id: string;
    event_version: number;
    participant_id: string;
    occurred_at: string;
  },
): Promise<AlumniEventOpsCheckInResponseDto> {
  await requireCapability(
    deps,
    actor,
    'event.check_in',
    'alumni.event.operate',
  );
  const matches = (row: CheckInRow) =>
    row.event_id === eventId &&
    row.participant_id === body.participant_id &&
    row.event_version === body.event_version &&
    row.actor_or_device === actor.userId &&
    row.corrects_id === null &&
    sameInstant(row.occurred_at, body.occurred_at);
  const replay = replayOrConflict(
    await priorByIntent(deps, actor, body.intent_id),
    matches,
  );
  if (replay) return checkInProjection(replay);

  const version = await ports.eventVersion(
    actor.tenantId,
    actor.organizationId,
    eventId,
    body.event_version,
  );
  await enforce(
    deps,
    actor,
    'event.check_in',
    checkInVerdict({
      operatorCapabilities: actor.capabilities,
      eventMatches: !!version,
      versionMatches: version?.version === body.event_version,
      participantRegistered: await participantRegistered(
        deps,
        actor,
        eventId,
        body.participant_id,
      ),
    }),
  );

  try {
    return await deps.prisma.$transaction(async (tx) => {
      // One original evidence item per participant and event version; any
      // later change goes through the append-only correction route.
      const existing = await tx.alumni_event_ops_check_ins.findFirst({
        where: {
          ...scopeOf(actor),
          event_id: eventId,
          event_version: body.event_version,
          participant_id: body.participant_id,
          corrects_id: null,
        },
        select: { id: true },
      });
      if (existing) throw domainError(ErrorCode.ALUMNI_VERSION_STALE);
      const row = await tx.alumni_event_ops_check_ins.create({
        data: {
          ...scopeOf(actor),
          event_id: eventId,
          event_version: body.event_version,
          participant_id: body.participant_id,
          actor_or_device: actor.userId,
          occurred_at: new Date(body.occurred_at),
          intent_id: body.intent_id,
        },
      });
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.userId,
          action: 'CREATE',
          resourceType: 'alumni.event.check_in.recorded',
          resourceId: row.id,
          schoolId: actor.organizationId,
          changes: { event_id: eventId, event_version: body.event_version },
        },
        { tx },
      );
      return checkInProjection(row);
    }, SERIALIZABLE);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // A concurrent request with the same intent won: answer its item or refuse.
    const winner = replayOrConflict(
      await priorByIntent(deps, actor, body.intent_id),
      matches,
    );
    if (!winner) throw domainError(ErrorCode.ALUMNI_VERSION_STALE);
    return checkInProjection(winner);
  }
}

export async function correctCheckIn(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  eventId: string,
  childId: string,
  body: { intent_id: string; occurred_at: string; reason: string },
): Promise<AlumniEventOpsCheckInResponseDto> {
  await requireCapability(
    deps,
    actor,
    'event.check_in.correct',
    'alumni.event.operate',
  );
  const matches = (row: CheckInRow) =>
    row.event_id === eventId &&
    row.corrects_id === childId &&
    row.actor_or_device === actor.userId &&
    row.correction_reason === body.reason &&
    sameInstant(row.occurred_at, body.occurred_at);
  const replay = replayOrConflict(
    await priorByIntent(deps, actor, body.intent_id),
    matches,
  );
  if (replay) return checkInProjection(replay);

  const original = await deps.prisma.alumni_event_ops_check_ins.findFirst({
    where: { ...scopeOf(actor), event_id: eventId, id: childId },
  });
  if (!original)
    await refuse(deps, actor, 'event.check_in.correct', {
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  const source = original as CheckInRow;

  try {
    return await deps.prisma.$transaction(async (tx) => {
      if (await isSuperseded(tx, actor, eventId, childId))
        throw domainError(ErrorCode.ALUMNI_VERSION_STALE);
      const chain = await correctionChain(tx, actor, eventId, childId);
      const row = await tx.alumni_event_ops_check_ins.create({
        data: {
          ...scopeOf(actor),
          event_id: eventId,
          event_version: source.event_version,
          participant_id: source.participant_id,
          actor_or_device: actor.userId,
          occurred_at: new Date(body.occurred_at),
          corrects_id: childId,
          correction_reason: body.reason,
          intent_id: body.intent_id,
        },
      });
      // Decisions resting on any superseded item in the chain now require
      // reassessment from the new head (the attendance route enforces it).
      const reassessmentRequired =
        await tx.alumni_event_ops_attendance_decisions.count({
          where: {
            ...scopeOf(actor),
            event_id: eventId,
            participant_id: source.participant_id,
            check_in_id: { in: chain },
          },
        });
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.userId,
          action: 'CREATE',
          resourceType: 'alumni.event.check_in.corrected',
          resourceId: row.id,
          schoolId: actor.organizationId,
          changes: {
            corrects_id: childId,
            reassessment_required: reassessmentRequired,
          },
        },
        { tx },
      );
      return checkInProjection(row, reassessmentRequired);
    }, SERIALIZABLE);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = replayOrConflict(
      await priorByIntent(deps, actor, body.intent_id),
      matches,
    );
    if (!winner) throw domainError(ErrorCode.ALUMNI_VERSION_STALE);
    return checkInProjection(winner);
  }
}
