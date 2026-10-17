import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { UserRole } from '../auth/roles.decorator';
import {
  type ActorOrganizationScope,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRowsForCapabilities,
} from '../common/organization-scope.helper';
import { type TransportRefusalReason } from '../common/graph-transport-policy-helper';
import { assignedTransportIds } from './transport-driver-scope.helper';
import {
  Db,
  TRANSPORT_OFFICER_ROLES,
  TRANSPORT_SCHEMA,
  TransportContext,
  logger,
  refusalReason,
} from './transport-core.helper';

/**
 * Redacted operational signal: a name and a reason, never an id or payload.
 *
 * OPS-ALERTING-001 GAP (spec section Observability & Operations): these are
 * structured log lines, not exported metrics, and no scheduler reads them yet.
 * The page on "an uncertain handover open longer than the school threshold"
 * needs the alerting stack to pair `transport_uncertain_handover_open`
 * raised/cleared lines (or to query the append-only events) and the threshold
 * and on-call route are owner decisions (OPEN item 5). The outbound-call
 * counter `transport_outbound_call_total` is structurally zero - no transport
 * source imports an outbound client, which the D5 runtime tripwires and static
 * sweep assert - so nothing is emitted for it.
 */
export function recordTransportSignal(signal: string, reason?: string): void {
  logger.log(
    JSON.stringify({
      message: 'TRANSPORT_SIGNAL',
      signal,
      ...(reason && { reason }),
    }),
  );
}

/** Effect audit, written in the SAME transaction as the effect it records. */
export async function auditTransport(
  db: Db,
  ctx: TransportContext,
  action: string,
  resource: { type: string; id?: string | null },
  changes: Record<string, unknown> = {},
): Promise<void> {
  await db.audit_logs.create({
    data: {
      tenant_id: ctx.tenantId,
      user_id: ctx.userId,
      action,
      resource_type: resource.type,
      resource_id: resource.id ?? null,
      changes: changes as Prisma.InputJsonValue,
      status: 'success',
    },
  });
}

export const DENIAL_SIGNALS: Partial<Record<TransportRefusalReason, string>> = {
  capacity_exceeded: 'transport_assignment_capacity_conflict_total',
  wrong_trip: 'transport_wrong_trip_total',
  stale_authority: 'transport_stale_authority_refusal_total',
};

/**
 * Denials are counted by operation and reason only: no learner, guardian,
 * recipient, trip, stop or school identifier and no payload (CLAUDE.md rule 8).
 */
export async function recordDenial(
  db: Db,
  ctx: TransportContext,
  operation: string,
  reason: TransportRefusalReason,
): Promise<void> {
  recordTransportSignal(
    DENIAL_SIGNALS[reason] ?? 'transport_refusal_total',
    reason,
  );
  try {
    await auditTransport(
      db,
      ctx,
      `transport.${operation}.denied`,
      { type: 'transport' },
      { reason },
    );
  } catch {
    // Auditing a refusal must never change the answer the caller receives.
  }
}

/** Run `work`; if it refuses with a typed reason, count it (outside any tx). */
export async function withDenialAudit<T>(
  db: Db,
  ctx: TransportContext,
  operation: string,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    const reason = refusalReason(error);
    if (reason) await recordDenial(db, ctx, operation, reason);
    throw error;
  }
}

export const scopeCovers = (
  scope: ActorOrganizationScope,
  organizationId: string,
) => scope.tenantWide || scope.organizationIds.includes(organizationId);

/** The tenant comes from the caller's profile, never from the client. */
export async function resolveActorTenant(
  prisma: Db,
  userId: string,
): Promise<string> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) throw new NotFoundException('No tenant for user');
  return profile.tenant_id;
}

export const VEHICLE_SELECT = {
  id: true,
  organization_id: true,
  capacity: true,
  insurance_policy: true,
  insurance_expiry: true,
  last_service_date: true,
  next_service_due: true,
} satisfies Prisma.transport_vehiclesSelect;
export type VehicleScopeRow = Prisma.transport_vehiclesGetPayload<{
  select: typeof VEHICLE_SELECT;
}>;

export const TRIP_SELECT = {
  id: true,
  vehicle_id: true,
  route_id: true,
  route_version_id: true,
  trip_date: true,
} satisfies Prisma.transport_tripsSelect;
export type TripRow = Prisma.transport_tripsGetPayload<{
  select: typeof TRIP_SELECT;
}>;

export interface TripAccess {
  trip: TripRow;
  vehicle: VehicleScopeRow;
  organizationId: string;
  kind: 'officer' | 'driver';
}

export function loadTripAndVehicle(db: Db, tenantId: string, tripId: string) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const trip = await db.transport_trips.findFirst({
      where: { id: tripId, tenant_id: tenantId },
      select: TRIP_SELECT,
    });
    const vehicle = trip
      ? await db.transport_vehicles.findFirst({
          where: { id: trip.vehicle_id, tenant_id: tenantId },
          select: VEHICLE_SELECT,
        })
      : null;
    if (!trip || !vehicle) throw new NotFoundException('Trip not found');
    return { trip, vehicle };
  });
}

/**
 * Resolve the caller's access to ONE trip. A trip of another tenant or school,
 * or a driver not assigned to its vehicle, is a 404 (the scanner never learns
 * whether it exists). `kind` tells the callers whether the actor is an officer
 * (school scope covers the vehicle's school) or an operator of the trip.
 *
 * POLICY (spec Key Entities): an operator is the staff member currently
 * assigned to the vehicle (`driver_vehicle_assignments`), so every operator of
 * a trip's vehicle - driver and attendant alike - may run any of that
 * vehicle's trips and no other vehicle's. `transport_trips.driver_id` is
 * deliberately not consulted: binding to it would lock the attendant who
 * scans the children out of every trip that names only the driver. Trip-level
 * binding would be a school policy decision (LB-07) and is not implemented.
 */
export async function resolveTripAccess(
  prisma: PrismaService,
  ctx: TransportContext,
  tripId: string,
): Promise<TripAccess> {
  const { trip, vehicle } = await loadTripAndVehicle(
    prisma,
    ctx.tenantId,
    tripId,
  );
  const rows = await resolveActorRoleRows(prisma, ctx.tenantId, ctx.userId);
  const officer = scopeFromRoleRowsForCapabilities(
    rows,
    TRANSPORT_OFFICER_ROLES,
  );
  const access = { trip, vehicle, organizationId: vehicle.organization_id };
  if (scopeCovers(officer, vehicle.organization_id)) {
    return { ...access, kind: 'officer' };
  }
  if (roleRowsAuthorizingCapabilities(rows, [UserRole.DRIVER]).length > 0) {
    const { vehicleIds } = await assignedTransportIds(
      prisma,
      ctx.userId,
      ctx.tenantId,
    );
    if (vehicleIds.includes(trip.vehicle_id))
      return { ...access, kind: 'driver' };
  }
  throw new NotFoundException('Trip not found');
}

/** The scope every handover-authority and custody read carries (tenant + leaf school). */
export const schoolScope = (tenantId: string, organizationId: string) => ({
  tenant_id: tenantId,
  organization_id: organizationId,
});
