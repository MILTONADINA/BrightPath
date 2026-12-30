import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  attendanceVerdict,
  permissionsFromParticipation,
  type AttendanceOutcome,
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
import {
  AlumniEventOpsDisclosurePermissionsDto,
  isSuperseded,
  requireCapability,
} from './alumni-event-checkin.helper';

/**
 * Feature 48 FR-011 / FR-009 / US-48.6: a reasoned, versioned attendance
 * decision recorded by a SEPARATE capability (`alumni.event.attendance`, not
 * the check-in operator's `alumni.event.operate`) from exact check-in evidence.
 *
 * - Registration alone never marks present or no-show: the decision must name
 *   a check-in item of this exact event, event version and participant;
 *   without one the verdict refuses ALUMNI.EVENT.EVIDENCE_REQUIRED.
 * - The evidence must be the current head of its correction chain. A decision
 *   resting on corrected (disputed) evidence is refused 409 until reassessed
 *   from the correcting item, which is how a correction marks dependent
 *   decisions for reassessment without mutating them.
 * - Compare-and-set on the decision version: `expected_version` must equal the
 *   current version (0 for none). The new decision is a new row with version
 *   + 1, so history is retained; earlier versions are never updated. The
 *   (tenant, event, participant, version) unique key settles a race.
 * - A wrong operator (capability missing), event or version is refused and
 *   the refusal is audited by code only, never with the participant.
 * - FR-009: the decision derives no survey, media or communication permission
 *   and this module writes no consent or grant row.
 */

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

export class AlumniEventOpsAttendanceResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  event_id!: string;

  @ApiProperty({ minimum: 1 })
  event_version!: number;

  @ApiProperty({
    format: 'uuid',
    description: 'Check-in evidence the decision rests on',
  })
  check_in_id!: string;

  @ApiProperty({ enum: ['PRESENT', 'ABSENT'] })
  outcome!: AttendanceOutcome;

  @ApiProperty({ maxLength: 500 })
  reason!: string;

  @ApiProperty({
    minimum: 1,
    description: 'Decision version (history retained as earlier versions)',
  })
  version!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Version this decision supersedes, if any',
  })
  supersedes_version!: number | null;

  @ApiProperty({ type: AlumniEventOpsDisclosurePermissionsDto })
  derived_permissions!: AlumniEventOpsDisclosurePermissionsDto;
}

type DecisionRow = {
  id: string;
  event_id: string;
  event_version: number;
  participant_id: string;
  check_in_id: string;
  outcome: string;
  reason: string;
  version: number;
  decided_by: string;
};

export interface AlumniEventAttendanceInput {
  intent_id: string;
  event_version: number;
  participant_id: string;
  check_in_id: string;
  outcome: AttendanceOutcome;
  reason: string;
  expected_version: number;
}

const scopeOf = (actor: AlumniOecActor) => ({
  tenant_id: actor.tenantId,
  organization_id: actor.organizationId,
});

const isUniqueViolation = (error: unknown) =>
  (error as { code?: string })?.code === 'P2002';

export function attendanceProjection(
  row: DecisionRow,
): AlumniEventOpsAttendanceResponseDto {
  return {
    id: row.id,
    event_id: row.event_id,
    event_version: row.event_version,
    check_in_id: row.check_in_id,
    outcome: row.outcome as AttendanceOutcome,
    reason: row.reason,
    version: row.version,
    supersedes_version: row.version > 1 ? row.version - 1 : null,
    derived_permissions: permissionsFromParticipation(),
  };
}

async function currentDecisionVersion(
  client: Pick<
    Prisma.TransactionClient,
    'alumni_event_ops_attendance_decisions'
  >,
  actor: AlumniOecActor,
  eventId: string,
  participantId: string,
): Promise<number> {
  const latest = await client.alumni_event_ops_attendance_decisions.findFirst({
    where: {
      ...scopeOf(actor),
      event_id: eventId,
      participant_id: participantId,
    },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  return latest?.version ?? 0;
}

export async function recordAttendanceDecision(
  deps: AlumniOecDeps,
  ports: AlumniEventOpsPorts,
  actor: AlumniOecActor,
  eventId: string,
  body: AlumniEventAttendanceInput,
): Promise<AlumniEventOpsAttendanceResponseDto> {
  const operation = 'event.attendance.decide';
  await requireCapability(deps, actor, operation, 'alumni.event.attendance');
  const matches = (row: DecisionRow) =>
    row.event_id === eventId &&
    row.event_version === body.event_version &&
    row.participant_id === body.participant_id &&
    row.check_in_id === body.check_in_id &&
    row.outcome === body.outcome &&
    row.reason === body.reason &&
    row.decided_by === actor.userId &&
    row.version === body.expected_version + 1;
  const prior = () =>
    deps.prisma.alumni_event_ops_attendance_decisions.findFirst({
      where: { ...scopeOf(actor), intent_id: body.intent_id },
    });
  const replay = replayOrConflict(await prior(), matches);
  if (replay) return attendanceProjection(replay);

  const version = await ports.eventVersion(
    actor.tenantId,
    actor.organizationId,
    eventId,
    body.event_version,
  );
  if (!version)
    await refuse(deps, actor, operation, {
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });

  // Evidence of THIS event, event version and participant; registration is
  // never read here, so a registration without evidence counts as zero.
  const evidence = await deps.prisma.alumni_event_ops_check_ins.findFirst({
    where: {
      ...scopeOf(actor),
      id: body.check_in_id,
      event_id: eventId,
      event_version: body.event_version,
      participant_id: body.participant_id,
    },
    select: { id: true },
  });
  await enforce(
    deps,
    actor,
    operation,
    attendanceVerdict({
      deciderCapabilities: actor.capabilities,
      evidenceForParticipant: evidence ? 1 : 0,
      eventVersionMatches: version?.version === body.event_version,
      currentDecisionVersion: await currentDecisionVersion(
        deps.prisma,
        actor,
        eventId,
        body.participant_id,
      ),
      expectedDecisionVersion: body.expected_version,
      reason: body.reason,
    }),
  );
  if (await isSuperseded(deps.prisma, actor, eventId, body.check_in_id)) {
    await refuse(deps, actor, operation, {
      code: ErrorCode.ALUMNI_VERSION_STALE,
    });
  }

  try {
    return await deps.prisma.$transaction(async (tx) => {
      // Re-check inside the transaction: compare-and-set and evidence head.
      if (
        (await currentDecisionVersion(
          tx,
          actor,
          eventId,
          body.participant_id,
        )) !== body.expected_version
      ) {
        throw domainError(ErrorCode.ALUMNI_VERSION_STALE);
      }
      if (await isSuperseded(tx, actor, eventId, body.check_in_id))
        throw domainError(ErrorCode.ALUMNI_VERSION_STALE);
      const row = await tx.alumni_event_ops_attendance_decisions.create({
        data: {
          ...scopeOf(actor),
          event_id: eventId,
          event_version: body.event_version,
          participant_id: body.participant_id,
          check_in_id: body.check_in_id,
          outcome: body.outcome,
          reason: body.reason,
          version: body.expected_version + 1,
          decided_by: actor.userId,
          intent_id: body.intent_id,
        },
      });
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.userId,
          action: 'CREATE',
          resourceType: 'alumni.event.attendance.decided',
          resourceId: row.id,
          schoolId: actor.organizationId,
          changes: {
            event_id: eventId,
            event_version: body.event_version,
            outcome: body.outcome,
            version: row.version,
          },
        },
        { tx },
      );
      return attendanceProjection(row);
    }, SERIALIZABLE);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // Either the same intent won concurrently (answer it) or another decision
    // took this version first (stale compare-and-set).
    const winner = replayOrConflict(await prior(), matches);
    if (!winner) throw domainError(ErrorCode.ALUMNI_VERSION_STALE);
    return attendanceProjection(winner);
  }
}
