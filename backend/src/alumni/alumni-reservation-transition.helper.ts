import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTIVE_RESERVATION_STATES,
  CAPACITY_STATES,
  audienceEligible,
  guestVerdict,
  isTransitionAllowed,
  placementFor,
  registrationWindow,
  replayVerdict,
  type ReservationState,
} from '../common/graph-alumni-event-model-policy-helper';
import { localWallClock } from './alumni-event-local-time.helper';
import {
  auditInTx,
  auditRefusal,
  emitSignal,
  intentDigest,
  intentReused,
  isUniqueViolation,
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
  AlumniEventGuestDto,
  AlumniEventReservationCreateDto,
} from './dto/alumni-event-model.dto';

/**
 * BPB-ALUMNI-EVENT-MODEL FR-007, FR-008, FR-010 - reservation lifecycle.
 *
 * A reservation is one participant on one event version. Every state change
 * APPENDS a transition carrying its own receipt, operation identity, the
 * server instant, the school-local value and its calendar version. A
 * cancelled row is never reactivated: re-registering creates a new row, so
 * history survives and partial unique indexes keep one active place per
 * (tenant, leaf, event, alumnus). A replayed intent returns the original
 * receipt; capacity is consumed per participant, guests included.
 */

const ACTIVE = [...ACTIVE_RESERVATION_STATES];
const CONSUMING = [...CAPACITY_STATES];
const RESERVATION_SOURCE = 'operator';

export function receiptView(
  reservation: {
    id: string;
    receipt_id: string;
    state: string;
    event_id: string;
    event_version: number;
    received_at_utc: Date;
    received_local: string;
    timezone_calendar_version: string;
    source: string;
    intent_id: string;
  },
  guestIds: string[] = [],
) {
  return {
    reservation_id: reservation.id,
    receipt_id: reservation.receipt_id,
    intent_id: reservation.intent_id,
    state: reservation.state,
    event_id: reservation.event_id,
    event_version: reservation.event_version,
    received_at_utc: reservation.received_at_utc,
    received_local: reservation.received_local,
    timezone_calendar_version: reservation.timezone_calendar_version,
    source: reservation.source,
    guest_ids: guestIds,
  };
}

/** Capacity units held for the event across every version (carry-forward safe). */
export async function consumedUnits(
  tx: AlumniEventTx,
  ctx: AlumniEventContext,
  eventId: string,
  organizationId: string,
): Promise<number> {
  const scope = {
    tenant_id: ctx.tenantId,
    organization_id: organizationId,
    event_id: eventId,
  };
  const [participants, guests] = await Promise.all([
    tx.alumni_event_reservations.count({
      where: { ...scope, state: { in: CONSUMING } },
    }),
    tx.alumni_event_guests.count({ where: { ...scope, state: 'reserved' } }),
  ]);
  return participants + guests;
}

async function replayReservation(
  tx: AlumniEventTx,
  ctx: AlumniEventContext,
  intentId: string,
  digest: string,
) {
  const prior = await tx.alumni_event_reservations.findFirst({
    where: { tenant_id: ctx.tenantId, intent_id: intentId },
  });
  const verdict = replayVerdict(prior, digest);
  if (verdict === 'conflict') throw intentReused();
  if (!prior) return null;
  emitSignal('registration_replay_suppressed');
  const guests = await tx.alumni_event_guests.findMany({
    where: { tenant_id: ctx.tenantId, reservation_id: prior.id },
    select: { id: true },
    take: 20,
  });
  return receiptView(
    prior,
    guests.map((guest) => guest.id),
  );
}

export async function requestReservation(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  eventId: string,
  body: AlumniEventReservationCreateDto,
) {
  const digest = intentDigest('reservation.request', { eventId, body });
  try {
    return await serializable(deps, (tx) =>
      requestReservationTx(deps, tx, ctx, eventId, body, digest),
    );
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // A racing duplicate: replay the winner's receipt, or refuse the second active place.
    const replay = await serializable(deps, (tx) =>
      replayReservation(tx, ctx, body.intent_id, digest),
    );
    if (replay) return replay;
    emitSignal('event_capacity_conflict');
    throw refusal(
      ErrorCode.ALUMNI_RESERVATION_DUPLICATE_ACTIVE,
      'An active reservation already exists',
    );
  }
}

async function requestReservationTx(
  deps: AlumniEventDeps,
  tx: AlumniEventTx,
  ctx: AlumniEventContext,
  eventId: string,
  body: AlumniEventReservationCreateDto,
  digest: string,
) {
  const replay = await replayReservation(tx, ctx, body.intent_id, digest);
  if (replay) return replay;
  const event = await loadScopedEvent(tx, ctx, eventId);
  const version = await loadPublishedVersion(tx, ctx, event);
  const alumnus = await tx.alumni.findFirst({
    where: {
      id: body.alumni_id,
      tenant_id: ctx.tenantId,
      students: { is: { organization_id: event.organization_id } },
    },
    select: {
      id: true,
      graduation_year: true,
      students: { select: { organization_id: true } },
    },
  });
  if (!alumnus) throw notFound(ErrorCode.ALUMNI_RESERVATION_NOT_FOUND);
  const consent = await deps.ports.eventConsent(
    ctx.tenantId,
    event.organization_id,
    alumnus.id,
  );
  const eligible = audienceEligible(
    {
      alumnusOrganizationId: alumnus.students.organization_id,
      graduationYear: alumnus.graduation_year,
      eventConsent: consent,
    },
    event.organization_id,
  );
  if (!eligible) {
    await auditRefusal(
      deps,
      ctx,
      'reservation.request',
      'audience_not_eligible',
    );
    throw refusal(
      ErrorCode.ALUMNI_AUDIENCE_NOT_ELIGIBLE,
      'Not in the derived event audience',
    );
  }
  const guests: AlumniEventGuestDto[] = body.guests ?? [];
  const guestPolicy = guests.length
    ? await deps.ports.guestIdentityPolicy(ctx.tenantId, event.organization_id)
    : null;
  const guestCheck = guestVerdict(guests, guestPolicy);
  if (!guestCheck.ok) {
    const codes = {
      guest_policy_undecided: ErrorCode.ALUMNI_GUEST_POLICY_UNDECIDED,
      guest_minor_refused: ErrorCode.ALUMNI_GUEST_MINOR_REFUSED,
      guest_consent_missing: ErrorCode.ALUMNI_GUEST_CONSENT_MISSING,
    } as const;
    throw refusal(codes[guestCheck.code], 'Guest reservation refused');
  }
  if (!version.policy_version_id) {
    throw refusal(
      ErrorCode.ALUMNI_EVENT_POLICY_REQUIRED,
      'Registration policy version not set',
    );
  }
  const policy = await tx.alumni_event_registration_policies.findFirst({
    where: {
      id: version.policy_version_id,
      tenant_id: ctx.tenantId,
      organization_id: event.organization_id,
    },
  });
  if (!policy) {
    throw refusal(
      ErrorCode.ALUMNI_EVENT_POLICY_REQUIRED,
      'Registration policy version not found',
    );
  }
  const duplicate = await tx.alumni_event_reservations.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: event.organization_id,
      event_id: event.id,
      alumni_id: alumnus.id,
      state: { in: ACTIVE },
    },
    select: { id: true },
  });
  if (duplicate) {
    throw refusal(
      ErrorCode.ALUMNI_RESERVATION_DUPLICATE_ACTIVE,
      'An active reservation already exists',
    );
  }
  const now = nowOf(deps);
  const window = registrationWindow(now, {
    windowStart: policy.window_start,
    windowEnd: policy.window_end,
  });
  if (window === 'not_open') {
    throw refusal(
      ErrorCode.ALUMNI_RESERVATION_WINDOW_NOT_OPEN,
      'Registration window is not open',
    );
  }
  let finalState: ReservationState = 'expired';
  if (window === 'open') {
    const placement = placementFor({
      capacity: policy.capacity,
      consumedUnits: await consumedUnits(
        tx,
        ctx,
        event.id,
        event.organization_id,
      ),
      requestedUnits: 1 + guests.length,
      waitlistEnabled: policy.waitlist_enabled,
    });
    if (placement === 'refused') {
      emitSignal('event_capacity_conflict');
      throw refusal(
        ErrorCode.ALUMNI_EVENT_CAPACITY_EXCEEDED,
        'Event is at capacity',
      );
    }
    finalState = placement;
  }
  const timezone = version.timezone as string;
  const calendar = version.timezone_calendar_version as string;
  const local = localWallClock(now, timezone);
  const reservation = await tx.alumni_event_reservations.create({
    data: {
      tenant_id: ctx.tenantId,
      organization_id: event.organization_id,
      event_id: event.id,
      event_version: version.version,
      alumni_id: alumnus.id,
      state: finalState,
      policy_version_id: policy.id,
      intent_id: body.intent_id,
      request_digest: digest,
      received_at_utc: now,
      received_local: local,
      timezone_calendar_version: calendar,
      source: RESERVATION_SOURCE,
      created_by: ctx.actorUserId,
    },
  });
  const transition = {
    tenant_id: ctx.tenantId,
    organization_id: event.organization_id,
    reservation_id: reservation.id,
    event_version: version.version,
    intent_id: body.intent_id,
    request_digest: digest,
    occurred_at: now,
    occurred_local: local,
    timezone_calendar_version: calendar,
    source: RESERVATION_SOURCE,
    actor_id: ctx.actorUserId,
    kind: 'TRANSITION',
  };
  await tx.alumni_event_reservation_transitions.createMany({
    data: [
      { ...transition, from_state: null, to_state: 'requested' },
      { ...transition, from_state: 'requested', to_state: finalState },
    ],
  });
  const guestState = finalState === 'registered' ? 'reserved' : finalState;
  const guestRows = [];
  if (finalState !== 'expired') {
    for (const guest of guests) {
      guestRows.push(
        await tx.alumni_event_guests.create({
          data: {
            tenant_id: ctx.tenantId,
            organization_id: event.organization_id,
            event_id: event.id,
            reservation_id: reservation.id,
            display_name: guest.display_name,
            consent_ref: guest.consent_ref,
            safeguarding_ref: guest.safeguarding_ref ?? null,
            guest_policy_version: guestPolicy?.version ?? '',
            state: guestState,
          },
          select: { id: true },
        }),
      );
    }
  }
  await auditInTx(deps, tx, ctx, {
    action: 'CREATE',
    resourceType: 'alumni.reservation.transitioned',
    resourceId: reservation.id,
    organizationId: event.organization_id,
    changes: {
      to_state: finalState,
      event_version: version.version,
      guests: guestRows.length,
    },
  });
  return receiptView(
    reservation,
    guestRows.map((row) => row.id),
  );
}

async function scopedReservation(
  tx: AlumniEventTx,
  ctx: AlumniEventContext,
  reservationId: string,
) {
  const reservation = await tx.alumni_event_reservations.findFirst({
    where: {
      id: reservationId,
      tenant_id: ctx.tenantId,
      organization_id: { in: scopedOrganizationIds(ctx) },
    },
  });
  if (!reservation) throw notFound(ErrorCode.ALUMNI_RESERVATION_NOT_FOUND);
  return reservation;
}

async function priorTransition(
  tx: AlumniEventTx,
  ctx: AlumniEventContext,
  reservationId: string,
  intentId: string,
  digest: string,
  guestId: string | null,
) {
  const prior = await tx.alumni_event_reservation_transitions.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      reservation_id: reservationId,
      intent_id: intentId,
      guest_id: guestId,
    },
    orderBy: { occurred_at: 'desc' },
  });
  if (replayVerdict(prior, digest) === 'conflict') throw intentReused();
  if (prior) emitSignal('registration_replay_suppressed');
  return prior;
}

function transitionView(row: {
  id: string;
  receipt_id: string;
  reservation_id: string;
  guest_id: string | null;
  from_state: string | null;
  to_state: string;
  kind: string;
  event_version: number;
  occurred_at: Date;
  occurred_local: string;
  intent_id: string;
}) {
  return {
    transition_id: row.id,
    receipt_id: row.receipt_id,
    reservation_id: row.reservation_id,
    guest_id: row.guest_id,
    from_state: row.from_state,
    to_state: row.to_state,
    kind: row.kind,
    event_version: row.event_version,
    occurred_at: row.occurred_at,
    occurred_local: row.occurred_local,
    intent_id: row.intent_id,
  };
}

/** FR-008: cancellation appends a transition; the row is never reactivated. */
export async function cancelReservation(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  reservationId: string,
  intentId: string,
) {
  const digest = intentDigest('reservation.cancel', {
    reservationId,
    intentId,
  });
  return serializable(deps, async (tx) => {
    const reservation = await scopedReservation(tx, ctx, reservationId);
    const prior = await priorTransition(
      tx,
      ctx,
      reservation.id,
      intentId,
      digest,
      null,
    );
    if (prior) return transitionView(prior);
    const from = reservation.state as ReservationState;
    if (!isTransitionAllowed(from, 'cancelled')) {
      throw refusal(
        ErrorCode.ALUMNI_RESERVATION_TRANSITION_INVALID,
        'Transition not allowed',
        {
          from_state: from,
          to_state: 'cancelled',
        },
      );
    }
    const moved = await tx.alumni_event_reservations.updateMany({
      where: {
        id: reservation.id,
        tenant_id: ctx.tenantId,
        organization_id: reservation.organization_id,
        state: from,
      },
      data: { state: 'cancelled', updated_at: new Date() },
    });
    if (moved.count !== 1) {
      throw refusal(
        ErrorCode.ALUMNI_RESERVATION_TRANSITION_INVALID,
        'Reservation changed concurrently',
      );
    }
    const now = nowOf(deps);
    const timezone = reservation.timezone_calendar_version
      .split('/')
      .slice(1)
      .join('/');
    const base = {
      tenant_id: ctx.tenantId,
      organization_id: reservation.organization_id,
      reservation_id: reservation.id,
      event_version: reservation.event_version,
      intent_id: intentId,
      request_digest: digest,
      occurred_at: now,
      occurred_local: localWallClock(now, timezone),
      timezone_calendar_version: reservation.timezone_calendar_version,
      source: RESERVATION_SOURCE,
      actor_id: ctx.actorUserId,
      kind: 'TRANSITION',
    };
    const activeGuests = await tx.alumni_event_guests.findMany({
      where: {
        tenant_id: ctx.tenantId,
        reservation_id: reservation.id,
        state: { not: 'cancelled' },
      },
      select: { id: true, state: true },
      take: 20,
    });
    await tx.alumni_event_guests.updateMany({
      where: {
        tenant_id: ctx.tenantId,
        reservation_id: reservation.id,
        state: { not: 'cancelled' },
      },
      data: { state: 'cancelled', cancelled_at: now },
    });
    const created = await tx.alumni_event_reservation_transitions.create({
      data: { ...base, from_state: from, to_state: 'cancelled' },
    });
    if (activeGuests.length) {
      await tx.alumni_event_reservation_transitions.createMany({
        data: activeGuests.map((guest) => ({
          ...base,
          guest_id: guest.id,
          from_state: guest.state,
          to_state: 'cancelled',
        })),
      });
    }
    await auditInTx(deps, tx, ctx, {
      action: 'UPDATE',
      resourceType: 'alumni.reservation.transitioned',
      resourceId: reservation.id,
      organizationId: reservation.organization_id,
      changes: {
        from_state: from,
        to_state: 'cancelled',
        guests: activeGuests.length,
      },
    });
    return transitionView(created);
  });
}

/** FR-010: cancelling one guest releases exactly that guest's capacity unit. */
export async function cancelGuest(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  reservationId: string,
  guestId: string,
  intentId: string,
) {
  const digest = intentDigest('guest.cancel', {
    reservationId,
    guestId,
    intentId,
  });
  return serializable(deps, async (tx) => {
    const reservation = await scopedReservation(tx, ctx, reservationId);
    const prior = await priorTransition(
      tx,
      ctx,
      reservation.id,
      intentId,
      digest,
      guestId,
    );
    if (prior) return transitionView(prior);
    const guest = await tx.alumni_event_guests.findFirst({
      where: {
        id: guestId,
        tenant_id: ctx.tenantId,
        organization_id: reservation.organization_id,
        reservation_id: reservation.id,
      },
    });
    if (!guest) throw notFound(ErrorCode.ALUMNI_RESERVATION_NOT_FOUND);
    if (guest.state === 'cancelled') {
      throw refusal(
        ErrorCode.ALUMNI_RESERVATION_TRANSITION_INVALID,
        'Guest already cancelled',
      );
    }
    const now = nowOf(deps);
    const moved = await tx.alumni_event_guests.updateMany({
      where: { id: guest.id, tenant_id: ctx.tenantId, state: guest.state },
      data: { state: 'cancelled', cancelled_at: now },
    });
    if (moved.count !== 1) {
      throw refusal(
        ErrorCode.ALUMNI_RESERVATION_TRANSITION_INVALID,
        'Guest changed concurrently',
      );
    }
    const timezone = reservation.timezone_calendar_version
      .split('/')
      .slice(1)
      .join('/');
    const created = await tx.alumni_event_reservation_transitions.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: reservation.organization_id,
        reservation_id: reservation.id,
        guest_id: guest.id,
        event_version: reservation.event_version,
        from_state: guest.state,
        to_state: 'cancelled',
        kind: 'TRANSITION',
        intent_id: intentId,
        request_digest: digest,
        occurred_at: now,
        occurred_local: localWallClock(now, timezone),
        timezone_calendar_version: reservation.timezone_calendar_version,
        source: RESERVATION_SOURCE,
        actor_id: ctx.actorUserId,
      },
    });
    await auditInTx(deps, tx, ctx, {
      action: 'UPDATE',
      resourceType: 'alumni.reservation.transitioned',
      resourceId: reservation.id,
      organizationId: reservation.organization_id,
      changes: { guest_cancelled: true },
    });
    return transitionView(created);
  });
}

/**
 * O-46-1 (e): on a new published version, active reservations carry forward
 * by an appended VERSION_CARRIED transition; nothing is cancelled silently.
 */
export async function carryActiveReservations(
  deps: AlumniEventDeps,
  tx: AlumniEventTx,
  ctx: AlumniEventContext,
  input: {
    eventId: string;
    organizationId: string;
    toVersion: number;
    intentId: string;
    timezoneCalendarVersion: string;
    timezone: string;
  },
): Promise<number> {
  const now = nowOf(deps);
  let carried = 0;
  let cursor: string | undefined;
  for (;;) {
    const page = await tx.alumni_event_reservations.findMany({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: input.organizationId,
        event_id: input.eventId,
        state: { in: ACTIVE },
        event_version: { lt: input.toVersion },
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: 100,
      select: { id: true, state: true },
    });
    if (page.length === 0) return carried;
    await tx.alumni_event_reservation_transitions.createMany({
      data: page.map((row) => ({
        tenant_id: ctx.tenantId,
        organization_id: input.organizationId,
        reservation_id: row.id,
        event_version: input.toVersion,
        from_state: row.state,
        to_state: row.state,
        kind: 'VERSION_CARRIED',
        intent_id: input.intentId,
        request_digest: intentDigest('reservation.carry', input),
        occurred_at: now,
        occurred_local: localWallClock(now, input.timezone),
        timezone_calendar_version: input.timezoneCalendarVersion,
        source: 'system',
        actor_id: ctx.actorUserId,
      })),
    });
    carried += page.length;
    cursor = page[page.length - 1].id;
  }
}

/** Keyset page (<= 100) of an event's reservations with individual guests. */
export async function listEventReservations(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  eventId: string,
  query: { limit?: number; cursor?: string },
) {
  const event = await loadScopedEvent(deps.prisma, ctx, eventId);
  const limit = Math.min(query.limit ?? 25, 100);
  const rows = await deps.prisma.alumni_event_reservations.findMany({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: event.organization_id,
      event_id: event.id,
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
    include: {
      alumni_event_guests: {
        where: { tenant_id: ctx.tenantId },
        select: { id: true, display_name: true, state: true },
        take: 20,
      },
    },
  });
  const items = rows.slice(0, limit).map((row) => ({
    ...receiptView(
      row,
      row.alumni_event_guests.map((guest) => guest.id),
    ),
    alumni_id: row.alumni_id,
    guests: row.alumni_event_guests,
  }));
  return {
    items,
    next_cursor:
      rows.length > limit ? items[items.length - 1].reservation_id : null,
  };
}

/** Append-only history of one reservation (bounded). */
export async function listReservationTransitions(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  reservationId: string,
) {
  const reservation = await scopedReservation(deps.prisma, ctx, reservationId);
  const rows = await deps.prisma.alumni_event_reservation_transitions.findMany({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: reservation.organization_id,
      reservation_id: reservation.id,
    },
    orderBy: [{ occurred_at: 'asc' }, { id: 'asc' }],
    take: 100,
  });
  return { items: rows.map(transitionView) };
}
