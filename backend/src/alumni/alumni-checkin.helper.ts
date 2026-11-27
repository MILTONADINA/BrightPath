import { ErrorCode } from '../common/errors/error-codes';
import {
  attendanceVerdict,
  replayVerdict,
} from '../common/graph-alumni-event-model-policy-helper';
import { localWallClock } from './alumni-event-local-time.helper';
import {
  auditInTx,
  intentDigest,
  intentReused,
  loadPublishedVersion,
  loadScopedEvent,
  notFound,
  nowOf,
  refusal,
  scopedOrganizationIds,
  serializable,
  type AlumniEventContext,
  type AlumniEventDeps,
  type AlumniEventTx,
} from './alumni-event-model.helper';
import type {
  AlumniEventAttendanceDecisionDto,
  AlumniEventCheckInCorrectionDto,
  AlumniEventCheckInDto,
} from './dto/alumni-event-model.dto';

/**
 * BPB-ALUMNI-EVENT-MODEL FR-009 / US-46.5 - check-in evidence and attendance.
 *
 * Registration never implies attended or no-show. Check-in is separate
 * evidence bound to the exact published event version, the participant, the
 * acting operator (and optional device) and the server's authoritative time.
 * A correction is appended and keeps the original evidence; attendance is a
 * later, separately permitted, versioned decision with its own provenance.
 * The former "attend by registration id" shortcut no longer exists.
 */

type Participant = {
  reservationId: string;
  guestId: string | null;
  participantKey: string;
};

/** The registered participant (or one reserved guest) of this exact event. */
async function resolveParticipant(
  tx: AlumniEventTx,
  ctx: AlumniEventContext,
  event: { id: string; organization_id: string },
  reservationId: string,
  guestId: string | undefined,
): Promise<Participant> {
  const reservation = await tx.alumni_event_reservations.findFirst({
    where: {
      id: reservationId,
      tenant_id: ctx.tenantId,
      organization_id: event.organization_id,
      event_id: event.id,
      state: 'registered',
    },
    select: { id: true },
  });
  if (!reservation) {
    throw refusal(
      ErrorCode.ALUMNI_CHECKIN_PARTICIPANT_INVALID,
      'Participant is not registered for this event',
    );
  }
  if (!guestId) {
    return {
      reservationId: reservation.id,
      guestId: null,
      participantKey: reservation.id,
    };
  }
  const guest = await tx.alumni_event_guests.findFirst({
    where: {
      id: guestId,
      tenant_id: ctx.tenantId,
      organization_id: event.organization_id,
      reservation_id: reservation.id,
      state: 'reserved',
    },
    select: { id: true },
  });
  if (!guest) {
    throw refusal(
      ErrorCode.ALUMNI_CHECKIN_PARTICIPANT_INVALID,
      'Guest is not reserved for this event',
    );
  }
  return {
    reservationId: reservation.id,
    guestId: guest.id,
    participantKey: guest.id,
  };
}

/** Evidence rows for the participant that no correction has voided. */
async function validEvidence(
  tx: AlumniEventTx,
  ctx: AlumniEventContext,
  eventId: string,
  participantKey: string,
) {
  const evidence = await tx.alumni_event_check_ins.findMany({
    where: {
      tenant_id: ctx.tenantId,
      event_id: eventId,
      participant_key: participantKey,
      kind: 'EVIDENCE',
    },
    select: { id: true, event_version: true },
    take: 50,
  });
  if (evidence.length === 0) return [];
  const corrected = await tx.alumni_event_check_ins.findMany({
    where: {
      tenant_id: ctx.tenantId,
      kind: 'CORRECTION',
      corrects_id: { in: evidence.map((row) => row.id) },
    },
    select: { corrects_id: true },
    take: 50,
  });
  const voided = new Set(corrected.map((row) => row.corrects_id));
  return evidence.filter((row) => !voided.has(row.id));
}

function checkInView(row: {
  id: string;
  event_id: string;
  event_version: number;
  reservation_id: string;
  guest_id: string | null;
  kind: string;
  corrects_id: string | null;
  actor_id: string | null;
  device_ref: string | null;
  occurred_at: Date;
  occurred_local: string;
}) {
  return {
    check_in_id: row.id,
    event_id: row.event_id,
    event_version: row.event_version,
    reservation_id: row.reservation_id,
    guest_id: row.guest_id,
    kind: row.kind,
    corrects_id: row.corrects_id,
    actor_id: row.actor_id,
    device_ref: row.device_ref,
    occurred_at: row.occurred_at,
    occurred_local: row.occurred_local,
  };
}

async function priorCheckIn(
  tx: AlumniEventTx,
  ctx: AlumniEventContext,
  intentId: string,
  digest: string,
) {
  const prior = await tx.alumni_event_check_ins.findFirst({
    where: { tenant_id: ctx.tenantId, intent_id: intentId },
  });
  if (replayVerdict(prior, digest) === 'conflict') throw intentReused();
  return prior;
}

export async function recordCheckIn(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  eventId: string,
  body: AlumniEventCheckInDto,
) {
  const digest = intentDigest('checkin.record', { eventId, body });
  return serializable(deps, async (tx) => {
    const prior = await priorCheckIn(tx, ctx, body.intent_id, digest);
    if (prior) return checkInView(prior);
    const event = await loadScopedEvent(tx, ctx, eventId);
    const version = await loadPublishedVersion(tx, ctx, event);
    if (version.version !== body.event_version) {
      throw refusal(
        ErrorCode.ALUMNI_CHECKIN_VERSION_MISMATCH,
        'Check-in names a different event version',
        {
          published_version: version.version,
        },
      );
    }
    const participant = await resolveParticipant(
      tx,
      ctx,
      event,
      body.reservation_id,
      body.guest_id,
    );
    const existing = await validEvidence(
      tx,
      ctx,
      event.id,
      participant.participantKey,
    );
    if (existing.length > 0) {
      throw refusal(
        ErrorCode.ALUMNI_CHECKIN_ALREADY_RECORDED,
        'Valid check-in evidence already exists',
        {
          check_in_id: existing[0].id,
        },
      );
    }
    const now = nowOf(deps);
    const row = await tx.alumni_event_check_ins.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: event.organization_id,
        event_id: event.id,
        event_version: version.version,
        reservation_id: participant.reservationId,
        guest_id: participant.guestId,
        participant_key: participant.participantKey,
        kind: 'EVIDENCE',
        actor_id: ctx.actorUserId,
        device_ref: body.device_ref ?? null,
        occurred_at: now,
        occurred_local: localWallClock(now, version.timezone as string),
        timezone_calendar_version: version.timezone_calendar_version as string,
        intent_id: body.intent_id,
        request_digest: digest,
      },
    });
    await auditInTx(deps, tx, ctx, {
      action: 'CREATE',
      resourceType: 'alumni.checkin.recorded',
      resourceId: row.id,
      organizationId: event.organization_id,
      changes: { event_version: version.version },
    });
    return checkInView(row);
  });
}

/** Append a correction; the original evidence is retained and grants nothing new. */
export async function correctCheckIn(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  checkInId: string,
  body: AlumniEventCheckInCorrectionDto,
) {
  const digest = intentDigest('checkin.correct', { checkInId, body });
  return serializable(deps, async (tx) => {
    const prior = await priorCheckIn(tx, ctx, body.intent_id, digest);
    if (prior) return checkInView(prior);
    const original = await tx.alumni_event_check_ins.findFirst({
      where: {
        id: checkInId,
        tenant_id: ctx.tenantId,
        organization_id: { in: scopedOrganizationIds(ctx) },
        kind: 'EVIDENCE',
      },
    });
    if (!original) throw notFound();
    const already = await tx.alumni_event_check_ins.findFirst({
      where: {
        tenant_id: ctx.tenantId,
        kind: 'CORRECTION',
        corrects_id: original.id,
      },
      select: { id: true },
    });
    if (already) {
      throw refusal(
        ErrorCode.ALUMNI_CHECKIN_ALREADY_CORRECTED,
        'Evidence already corrected',
      );
    }
    const now = nowOf(deps);
    const timezone = original.timezone_calendar_version
      .split('/')
      .slice(1)
      .join('/');
    const row = await tx.alumni_event_check_ins.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: original.organization_id,
        event_id: original.event_id,
        event_version: original.event_version,
        reservation_id: original.reservation_id,
        guest_id: original.guest_id,
        participant_key: original.participant_key,
        kind: 'CORRECTION',
        corrects_id: original.id,
        correction_reason: body.reason,
        actor_id: ctx.actorUserId,
        occurred_at: now,
        occurred_local: localWallClock(now, timezone),
        timezone_calendar_version: original.timezone_calendar_version,
        intent_id: body.intent_id,
        request_digest: digest,
      },
    });
    await auditInTx(deps, tx, ctx, {
      action: 'CREATE',
      resourceType: 'alumni.checkin.corrected',
      resourceId: row.id,
      organizationId: original.organization_id,
      // Dependent attendance decisions are reassessed: their evidence is now voided.
      changes: { corrects_id: original.id, attendance_reassessment: true },
    });
    return checkInView(row);
  });
}

/** A reasoned, versioned attendance decision derived from evidence (CAS). */
export async function decideAttendance(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  eventId: string,
  body: AlumniEventAttendanceDecisionDto,
) {
  const digest = intentDigest('attendance.decide', { eventId, body });
  return serializable(deps, async (tx) => {
    const prior = await tx.alumni_event_attendance_decisions.findFirst({
      where: { tenant_id: ctx.tenantId, intent_id: body.intent_id },
    });
    const replay = replayVerdict(prior, digest);
    if (replay === 'conflict') throw intentReused();
    if (prior) return prior;
    const event = await loadScopedEvent(tx, ctx, eventId);
    const version = await loadPublishedVersion(tx, ctx, event);
    const participant = await resolveParticipant(
      tx,
      ctx,
      event,
      body.reservation_id,
      body.guest_id,
    );
    const latest = await tx.alumni_event_attendance_decisions.findFirst({
      where: {
        tenant_id: ctx.tenantId,
        event_id: event.id,
        participant_key: participant.participantKey,
      },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const evidence = await validEvidence(
      tx,
      ctx,
      event.id,
      participant.participantKey,
    );
    const cited = body.evidence_check_in_id
      ? evidence.find((row) => row.id === body.evidence_check_in_id)
      : evidence[0];
    if (body.evidence_check_in_id && !cited) {
      throw refusal(
        ErrorCode.ALUMNI_ATTENDANCE_REFUSED,
        'Cited evidence is not valid for this participant',
        {
          reason: 'attendance_evidence_required',
        },
      );
    }
    const now = nowOf(deps);
    const verdict = attendanceVerdict({
      decision: body.decision,
      hasValidEvidence: evidence.length > 0,
      eventEnded: Boolean(
        version.end_utc && version.end_utc.getTime() <= now.getTime(),
      ),
      expectedVersion: body.expected_version,
      currentVersion: latest?.version ?? 0,
    });
    if (!verdict.ok) {
      const code =
        verdict.code === 'attendance_version_stale'
          ? ErrorCode.ALUMNI_ATTENDANCE_VERSION_STALE
          : ErrorCode.ALUMNI_ATTENDANCE_REFUSED;
      throw refusal(code, 'Attendance decision refused', {
        reason: verdict.code,
      });
    }
    const row = await tx.alumni_event_attendance_decisions.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: event.organization_id,
        event_id: event.id,
        event_version: version.version,
        reservation_id: participant.reservationId,
        guest_id: participant.guestId,
        participant_key: participant.participantKey,
        decision: body.decision,
        reason: body.reason,
        evidence_check_in_id:
          body.decision === 'ATTENDED' ? (cited?.id ?? null) : null,
        version: body.expected_version + 1,
        decided_by: ctx.actorUserId,
        decided_at: now,
        intent_id: body.intent_id,
        request_digest: digest,
      },
    });
    await auditInTx(deps, tx, ctx, {
      action: 'CREATE',
      resourceType: 'alumni.attendance.decided',
      resourceId: row.id,
      organizationId: event.organization_id,
      changes: { decision: body.decision, version: row.version },
    });
    return row;
  });
}
