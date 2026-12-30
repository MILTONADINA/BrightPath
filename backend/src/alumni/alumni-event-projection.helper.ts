import { ErrorCode } from '../common/errors/error-codes';
import {
  accommodationProjection,
  feeClearanceFrom,
  replayVerdict,
  type FeeClearance,
} from '../common/graph-alumni-event-model-policy-helper';
import {
  auditInTx,
  holdsCapability,
  intentDigest,
  intentReused,
  loadScopedEvent,
  notFound,
  refusal,
  scopedOrganizationIds,
  serializable,
  type AlumniEventContext,
  type AlumniEventDeps,
} from './alumni-event-model.helper';
import { consumedUnits } from './alumni-reservation-transition.helper';
import type {
  AlumniEventAccommodationDto,
  AlumniEventModelPageQueryDto,
} from './dto/alumni-event-model.dto';

/**
 * BPB-ALUMNI-EVENT-MODEL FR-011 / US-46.7 - operator projections.
 *
 * Operators see the minimum registration and accommodation projection: the
 * operational adjustment only, never the protected dietary or medical basis,
 * which lives in a restricted partition read through its own capability and
 * audited per read. Fee clearance is read from the finance authority; an
 * unlinked or unresolved obligation is UNKNOWN, never CLEARED.
 */

const OPERATIONAL_STATES = ['capacity_held', 'registered', 'waitlisted'];

export async function eventOperationsView(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  eventId: string,
  query: AlumniEventModelPageQueryDto,
) {
  const event = await loadScopedEvent(deps.prisma, ctx, eventId);
  const limit = Math.min(query.limit ?? 25, 100);
  const version = event.published_version
    ? await deps.prisma.alumni_event_versions.findFirst({
        where: {
          tenant_id: ctx.tenantId,
          organization_id: event.organization_id,
          event_id: event.id,
          version: event.published_version,
        },
        select: { fee_obligation_ref: true, policy_version_id: true },
      })
    : null;
  const policy = version?.policy_version_id
    ? await deps.prisma.alumni_event_registration_policies.findFirst({
        where: {
          id: version.policy_version_id,
          tenant_id: ctx.tenantId,
          organization_id: event.organization_id,
        },
        select: { capacity: true },
      })
    : null;
  const rows = await deps.prisma.alumni_event_reservations.findMany({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: event.organization_id,
      event_id: event.id,
      state: { in: OPERATIONAL_STATES },
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
    select: {
      id: true,
      alumni_id: true,
      state: true,
      event_version: true,
      alumni_event_guests: {
        where: { tenant_id: ctx.tenantId, state: { not: 'cancelled' } },
        select: { id: true },
        take: 20,
      },
      alumni_event_accommodations: {
        where: { tenant_id: ctx.tenantId },
        select: {
          id: true,
          reservation_id: true,
          operational_adjustment: true,
        },
        orderBy: { created_at: 'desc' },
        take: 5,
      },
    },
  });
  const page = rows.slice(0, limit);
  const showFees = await holdsCapability(
    deps,
    ctx,
    'alumni.event.fee.read',
    event.organization_id,
  );
  const items = [];
  for (const row of page) {
    let fee: FeeClearance | 'NOT_APPLICABLE' | undefined;
    if (showFees) {
      fee = version?.fee_obligation_ref
        ? feeClearanceFrom(
            await deps.ports.participantFeeClearance(
              ctx.tenantId,
              version.fee_obligation_ref,
              row.alumni_id,
            ),
          )
        : 'NOT_APPLICABLE';
    }
    items.push({
      reservation_id: row.id,
      state: row.state,
      event_version: row.event_version,
      guest_count: row.alumni_event_guests.length,
      accommodations: row.alumni_event_accommodations.map(
        accommodationProjection,
      ),
      ...(fee ? { fee_clearance: fee } : {}),
    });
  }
  const consumed = await consumedUnits(
    deps.prisma,
    ctx,
    event.id,
    event.organization_id,
  );
  return {
    items,
    next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    capacity: policy?.capacity ?? null,
    consumed_units: consumed,
    // O-46-1 (e): a capacity reduction goes to an operator reconciliation list.
    over_capacity: policy ? consumed > policy.capacity : false,
  };
}

async function scopedReservation(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  reservationId: string,
) {
  const reservation = await deps.prisma.alumni_event_reservations.findFirst({
    where: {
      id: reservationId,
      tenant_id: ctx.tenantId,
      organization_id: { in: scopedOrganizationIds(ctx) },
    },
    select: { id: true, organization_id: true, state: true },
  });
  if (!reservation) throw notFound(ErrorCode.ALUMNI_RESERVATION_NOT_FOUND);
  return reservation;
}

/** Operational text in the normal partition; the protected basis in the restricted one. */
export async function recordAccommodation(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  reservationId: string,
  body: AlumniEventAccommodationDto,
) {
  const reservation = await scopedReservation(deps, ctx, reservationId);
  if (reservation.state === 'cancelled' || reservation.state === 'expired') {
    throw refusal(
      ErrorCode.ALUMNI_RESERVATION_TRANSITION_INVALID,
      'Reservation is not active',
    );
  }
  const digest = intentDigest('accommodation.record', { reservationId, body });
  return serializable(deps, async (tx) => {
    const prior = await tx.alumni_event_accommodations.findFirst({
      where: { tenant_id: ctx.tenantId, intent_id: body.intent_id },
    });
    const verdict = replayVerdict(prior, digest);
    if (verdict === 'conflict') throw intentReused();
    if (prior) return accommodationProjection(prior);
    const basis = body.protected_basis
      ? await tx.alumni_event_accommodation_bases.create({
          data: {
            tenant_id: ctx.tenantId,
            organization_id: reservation.organization_id,
            reservation_id: reservation.id,
            basis: body.protected_basis,
            recorded_by: ctx.actorUserId,
          },
          select: { id: true },
        })
      : null;
    const row = await tx.alumni_event_accommodations.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: reservation.organization_id,
        reservation_id: reservation.id,
        operational_adjustment: body.operational_adjustment,
        restricted_basis_id: basis?.id ?? null,
        intent_id: body.intent_id,
        request_digest: digest,
        recorded_by: ctx.actorUserId,
      },
    });
    await auditInTx(deps, tx, ctx, {
      action: 'CREATE',
      resourceType: 'alumni.accommodation.recorded',
      resourceId: row.id,
      organizationId: reservation.organization_id,
      changes: { has_restricted_basis: Boolean(basis) },
    });
    return accommodationProjection(row);
  });
}

/** Restricted-partition read: capability-gated (404 otherwise) and audited before release. */
export async function readAccommodationBasis(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  reservationId: string,
) {
  const reservation = await scopedReservation(deps, ctx, reservationId);
  return serializable(deps, async (tx) => {
    const rows = await tx.alumni_event_accommodation_bases.findMany({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: reservation.organization_id,
        reservation_id: reservation.id,
      },
      select: { id: true, basis: true, created_at: true },
      orderBy: { created_at: 'desc' },
      take: 20,
    });
    await auditInTx(deps, tx, ctx, {
      action: 'READ',
      resourceType: 'alumni.accommodation.read',
      resourceId: reservation.id,
      organizationId: reservation.organization_id,
      changes: { rows: rows.length },
    });
    return { reservation_id: reservation.id, items: rows };
  });
}
