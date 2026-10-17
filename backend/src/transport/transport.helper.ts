import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  Prisma,
  type route_stops,
  type transport_custody_events,
  type transport_handover_authorities,
  type transport_incident_escalations,
  type transport_incidents,
  type transport_route_versions,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { UserRole } from '../auth/roles.decorator';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRowsForCapabilities,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  TRANSPORT_COPY,
  TRANSPORT_OUTAGE,
  TRANSPORT_REFUSALS,
  classifyIncident,
  deriveCustodyState,
  evaluateAlighting,
  evaluateAssignment,
  evaluateAssignmentEnd,
  evaluateHandoverResolution,
  evaluateIncidentEscalation,
  evaluateOutage,
  evaluateVehicleRecords,
  formatRecordedProgress,
  isAuthorityCurrent,
  nextRouteVersion,
  parseEvidencePolicy,
  projectAssignmentView,
  projectDraftRoute,
  projectPublishedRoute,
  reconcileBoardingCapture,
  type CustodyEventKind,
  type CustodyState,
  type HandoverAuthority,
  type RouteStopInput,
  type TransportRefusalReason,
  type VehicleEvidenceItem,
  type VehicleRecordsVerdict,
} from '../common/graph-transport-policy-helper';
import {
  replayPayloadMatches,
  storedLocation,
  type ReplayPayload,
} from './transport-replay-payload.helper';
import { toDateOnly } from './transport-date-only.helper';
import {
  parseStoredStops,
  stopsToJson,
} from './transport-route-stops-json.helper';
import { assignedTransportIds } from './transport-driver-scope.helper';
import {
  CONTENDED_SERIALIZABLE_ATTEMPTS,
  runSerializableTransportTransaction,
} from './transport-assignment-idempotency.helper';
import {
  TRANSPORT_OPERATION_ROLES,
  TRANSPORT_VEHICLE_DETAIL_ROLES,
  resolveTransportOrganizationScope,
  transportOrganizationWhere,
} from './transport-read-organization-scope.helper';

/**
 * BPA-TRANSPORT D3 server primitives (feature 38).
 *
 * Child-custody grade transport operations on top of the pure verdicts of
 * common/graph-transport-policy-helper.ts. Prisma runs as service_role and
 * BYPASSES RLS, so every query below predicates tenant_id and, where the row
 * is school-owned, the leaf organization_id explicitly; a foreign trip,
 * learner, route or incident answers 404 and never reveals existence.
 *
 * Nothing here makes an outbound call: no HTTP client, mail, SMS or push is
 * imported. Recording an incident or an escalation writes rows and an audit
 * entry only (SC-005). Error codes are working labels in the
 * DOMAIN.CATEGORY.SPECIFIC form carried in the exception body; registering
 * them in common/errors/error-codes.ts belongs to feature 53.
 *
 * This file is a helper (uncapped) so the services stay thin delegates.
 */

type Db = Prisma.TransactionClient;
type CustodyRow = transport_custody_events;

export interface TransportContext {
  tenantId: string;
  userId: string;
}

export const TRANSPORT_OFFICER_ROLES = TRANSPORT_OPERATION_ROLES;
export const TRANSPORT_OPERATOR_ROLES = [
  ...TRANSPORT_OPERATION_ROLES,
  UserRole.DRIVER,
] as const;
/** School policy lives in tenant_settings (LB-07); BrightPath invents no value. */
export const TRANSPORT_POLICY_CATEGORY = 'transport_policy';

const logger = new Logger('Transport');

/**
 * Every table and column this module adds ships in ONE migration that
 * `supabase/migrations/` queues but production may not carry yet
 * (INV-CONTRACT-008). Each call path that needs it runs inside
 * `requireAppliedSchema(...TRANSPORT_SCHEMA, ...)`, so a deployment without it
 * answers a 503 that names the migration instead of an opaque 500; there is no
 * substitute for an absent table, so there is no fallback either.
 */
export const BPA_TRANSPORT_MIGRATION = '20261009003800_bpa_transport.sql';
export const TRANSPORT_SCHEMA = [
  'School transport',
  BPA_TRANSPORT_MIGRATION,
] as const;

/**
 * `transport_trips` columns that exist only after the migration. Legacy trip
 * reads and writes project around them (an unprojected read selects every
 * scalar the Prisma model declares) so they keep working on the applied schema.
 */
export const TRANSPORT_TRIPS_UNAPPLIED_OMIT = {
  organization_id: true,
  route_version_id: true,
} as const;

// ------------------------------------------------------------------ errors

const REFUSAL_MESSAGES: Record<TransportRefusalReason, string> = {
  capacity_exceeded: 'This trip has no free seat.',
  consent_required:
    'Guardian custody and consent are required for this assignment.',
  wrong_trip: 'This learner is not assigned to this trip.',
  stale_authority: 'The pickup authority is not current.',
  handover_unverified: 'The recipient could not be verified for release.',
  vehicle_records_incomplete: 'The vehicle records are incomplete.',
  not_boarded: 'This learner has not been recorded as boarded.',
  handover_uncertain_open:
    'An uncertain handover is open and needs a named human resolution.',
  handover_not_open: 'There is no open uncertain handover to resolve.',
  actor_not_authorized: 'This action needs a different authorized person.',
  route_not_published: 'The route has no published version.',
  custody_open:
    'This learner is on board; record the handover before ending the seat.',
};

const REFUSAL_EXCEPTION = {
  403: ForbiddenException,
  404: NotFoundException,
  409: ConflictException,
} as const;

/** Typed refusal: the code is the discriminator, the text carries no detail. */
export function refusalException(
  reason: TransportRefusalReason,
): HttpException {
  const { status, code } = TRANSPORT_REFUSALS[reason];
  return new REFUSAL_EXCEPTION[status]({
    code,
    message: REFUSAL_MESSAGES[reason],
  });
}

export const intentConflict = () =>
  new ConflictException({
    code: 'TRANSPORT.INTENT.CONFLICT',
    message: 'This request id was already used for a different request.',
  });

/** A winner we expected to find but cannot: the id belongs to a different request. */
export function orConflict<T>(winner: T | null): T {
  if (winner === null) throw intentConflict();
  return winner;
}

/** The refusal reason an exception carries, or null for any other error. */
export function refusalReason(error: unknown): TransportRefusalReason | null {
  if (!(error instanceof HttpException)) return null;
  const body = error.getResponse();
  const code =
    typeof body === 'object' && body !== null
      ? (body as { code?: unknown }).code
      : undefined;
  const reasons = Object.keys(TRANSPORT_REFUSALS) as TransportRefusalReason[];
  return (
    reasons.find((reason) => TRANSPORT_REFUSALS[reason].code === code) ?? null
  );
}

type CustodyOperation = 'board' | 'alight' | 'incident';
const OUTAGE_CODES = /^(P1001|P1002|P1008|P1017|P2024|P2028)$/;

/** Connection, pool and timeout failures: the write is NOT confirmed. */
export function isInfrastructureOutage(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientInitializationError ||
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      OUTAGE_CODES.test(error.code))
  );
}

/**
 * FR-008/FR-010: when a custody or incident write cannot be confirmed the
 * answer is 503 with the manual-procedure code and text - never a success and
 * never a custody state the application cannot confirm. Programming errors
 * are not dressed up as outages.
 */
export async function guardOutage<T>(
  operation: CustodyOperation,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (!isInfrastructureOutage(error)) throw error;
    const view = evaluateOutage({ serverReachable: false, operation });
    throw new ServiceUnavailableException({
      code: TRANSPORT_OUTAGE.code,
      message: view.message ?? TRANSPORT_COPY.notConfirmedManual,
    });
  }
}

export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

// ------------------------------------------------------- audit and signals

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

const DENIAL_SIGNALS: Partial<Record<TransportRefusalReason, string>> = {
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

// --------------------------------------------------------- scope and access

const scopeCovers = (scope: ActorOrganizationScope, organizationId: string) =>
  scope.tenantWide || scope.organizationIds.includes(organizationId);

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

const VEHICLE_SELECT = {
  id: true,
  organization_id: true,
  capacity: true,
  insurance_policy: true,
  insurance_expiry: true,
  last_service_date: true,
  next_service_due: true,
} satisfies Prisma.transport_vehiclesSelect;
type VehicleScopeRow = Prisma.transport_vehiclesGetPayload<{
  select: typeof VEHICLE_SELECT;
}>;

const TRIP_SELECT = {
  id: true,
  vehicle_id: true,
  route_id: true,
  route_version_id: true,
  trip_date: true,
} satisfies Prisma.transport_tripsSelect;
type TripRow = Prisma.transport_tripsGetPayload<{ select: typeof TRIP_SELECT }>;

export interface TripAccess {
  trip: TripRow;
  vehicle: VehicleScopeRow;
  organizationId: string;
  kind: 'officer' | 'driver';
}

function loadTripAndVehicle(db: Db, tenantId: string, tripId: string) {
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

// --------------------------------------------------- policy and vehicle records

export async function readTransportPolicy(db: Db, tenantId: string) {
  const row = await db.tenant_settings.findFirst({
    where: { tenant_id: tenantId, setting_category: TRANSPORT_POLICY_CATEGORY },
    select: { settings: true },
  });
  const settings = row?.settings ?? null;
  return {
    evidence: parseEvidencePolicy(settings),
    guardianPathEnabled:
      (settings as { guardian_assignment_enabled?: unknown } | null)
        ?.guardian_assignment_enabled === true,
  };
}

const DAY_MS = 86_400_000;

/** The vehicle's own insurance/service dates count as evidence (dates are valid through their day). */
function legacyVehicleEvidence(
  vehicle: VehicleScopeRow,
): VehicleEvidenceItem[] {
  const items: VehicleEvidenceItem[] = [];
  const endOfDay = (date: Date | null) =>
    date ? new Date(date.getTime() + DAY_MS) : null;
  if (vehicle.insurance_policy) {
    items.push({
      kind: 'insurance',
      expiresAt: endOfDay(vehicle.insurance_expiry),
      reference: vehicle.insurance_policy,
    });
  }
  if (vehicle.last_service_date) {
    items.push({
      kind: 'service',
      expiresAt: endOfDay(vehicle.next_service_due),
      reference: `serviced ${vehicle.last_service_date.toISOString().slice(0, 10)}`,
    });
  }
  return items;
}

/** Evidence rows win; the vehicle's own fields fill kinds that have no row. */
export function loadVehicleEvidence(
  db: Db,
  tenantId: string,
  vehicle: VehicleScopeRow,
): Promise<VehicleEvidenceItem[]> {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const rows = await db.transport_vehicle_evidence.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: vehicle.organization_id,
        vehicle_id: vehicle.id,
      },
      select: { kind: true, expires_at: true, reference: true },
      take: 100,
    });
    const items = rows.map((row) => ({
      kind: row.kind,
      expiresAt: row.expires_at,
      reference: row.reference,
    }));
    const present = new Set(items.map((item) => item.kind));
    return [
      ...items,
      ...legacyVehicleEvidence(vehicle).filter(
        (item) => !present.has(item.kind),
      ),
    ];
  });
}

export async function vehicleRecordsFor(
  db: Db,
  tenantId: string,
  vehicle: VehicleScopeRow,
  now = new Date(),
): Promise<VehicleRecordsVerdict> {
  const [evidence, policy] = await Promise.all([
    loadVehicleEvidence(db, tenantId, vehicle),
    readTransportPolicy(db, tenantId),
  ]);
  return evaluateVehicleRecords({
    capacity: vehicle.capacity,
    evidence,
    policy: policy.evidence,
    now,
  });
}

/** FR-013/FR-014: records status for one vehicle in the caller's school scope. */
export async function getVehicleRecordsView(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  vehicleId: string,
) {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    TRANSPORT_VEHICLE_DETAIL_ROLES,
  );
  const vehicle = await prisma.transport_vehicles.findFirst({
    where: {
      id: vehicleId,
      tenant_id: tenantId,
      ...transportOrganizationWhere(scope),
    },
    select: VEHICLE_SELECT,
  });
  if (!vehicle) throw new NotFoundException('Vehicle not found');
  return {
    vehicleId: vehicle.id,
    ...(await vehicleRecordsFor(prisma, tenantId, vehicle)),
  };
}

export interface VehicleEvidenceInput {
  kind: string;
  expires_at?: string | null;
  reference: string;
}

/** Upsert by (tenant, vehicle, kind); the vehicle's school is the row's school. */
export function upsertVehicleEvidence(
  db: Db,
  ctx: TransportContext,
  vehicle: { id: string; organization_id: string },
  items: readonly VehicleEvidenceInput[],
): Promise<void> {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    for (const item of items) {
      const expiresAt = item.expires_at ? new Date(item.expires_at) : null;
      await db.transport_vehicle_evidence.upsert({
        where: {
          tenant_id_vehicle_id_kind: {
            tenant_id: ctx.tenantId,
            vehicle_id: vehicle.id,
            kind: item.kind,
          },
        },
        create: {
          tenant_id: ctx.tenantId,
          organization_id: vehicle.organization_id,
          vehicle_id: vehicle.id,
          kind: item.kind,
          expires_at: expiresAt,
          reference: item.reference,
          recorded_by: ctx.userId,
        },
        update: {
          expires_at: expiresAt,
          reference: item.reference,
          recorded_by: ctx.userId,
          updated_at: new Date(),
        },
      });
    }
  });
}

/** Register a vehicle with its evidence in one transaction and report records. */
export async function createVehicleWithEvidence(
  prisma: PrismaService,
  data: Prisma.transport_vehiclesUncheckedCreateInput & {
    evidence?: VehicleEvidenceInput[];
  },
  actorUserId: string,
) {
  const { evidence = [], ...vehicleData } = data;
  const ctx = { tenantId: vehicleData.tenant_id, userId: actorUserId };
  return prisma.$transaction(async (tx) => {
    const vehicle = await tx.transport_vehicles.create({
      data: {
        ...vehicleData,
        // insurance_expiry is a date-only (@db.Date) column; coerce raw string.
        insurance_expiry: toDateOnly(vehicleData.insurance_expiry),
      },
    });
    await upsertVehicleEvidence(tx, ctx, vehicle, evidence);
    await auditTransport(
      tx,
      ctx,
      'transport.vehicle.registered',
      { type: 'transport_vehicle', id: vehicle.id },
      { evidence: evidence.length },
    );
    return {
      ...vehicle,
      records: await vehicleRecordsFor(tx, ctx.tenantId, vehicle),
    };
  });
}

/** Update a vehicle (and any evidence sent with it) and report records. */
export async function updateVehicleWithEvidence(
  prisma: PrismaService,
  ctx: TransportContext,
  vehicle: { id: string; organization_id: string },
  data: Prisma.transport_vehiclesUncheckedUpdateInput & {
    evidence?: VehicleEvidenceInput[];
  },
) {
  const { evidence = [], ...vehicleData } = data;
  return prisma.$transaction(async (tx) => {
    const updated = await tx.transport_vehicles.update({
      where: { id: vehicle.id, tenant_id: ctx.tenantId },
      data: {
        ...vehicleData,
        insurance_expiry: toDateOnly(vehicleData.insurance_expiry),
        updated_at: new Date(),
      },
    });
    await upsertVehicleEvidence(tx, ctx, vehicle, evidence);
    await auditTransport(
      tx,
      ctx,
      'transport.vehicle.updated',
      { type: 'transport_vehicle', id: vehicle.id },
      { evidence: evidence.length },
    );
    return {
      ...updated,
      records: await vehicleRecordsFor(tx, ctx.tenantId, updated),
    };
  });
}

// ------------------------------------------------------------ trip assignment

export interface AssignLearnerInput {
  tenantId: string;
  tripId: string;
  studentId: string;
  consentRef: string;
  intentId: string;
}

/** The scope every handover-authority and custody read carries (tenant + leaf school). */
const schoolScope = (tenantId: string, organizationId: string) => ({
  tenant_id: tenantId,
  organization_id: organizationId,
});

// OPEN (feature 38, owner/spec decision before D4): the specification lists no
// operation that CREATES or REVOKES a handover authority, yet boarding and
// release depend on one, so rows enter only through a reviewed school
// procedure today. Its endpoint, capability and the custody/consent model
// (LB-08) are not invented here.
/**
 * The authorities that decide one question, read exactly instead of as an
 * arbitrary prefix: the CURRENT row (revocation and window in the predicate),
 * else - when a recipient is named - that recipient's latest row, so the pure
 * verdict can tell a stale authority (a row exists, none is current) from an
 * unverified recipient (no row at all). The pure `isAuthorityCurrent` remains
 * the single judge of every row returned.
 */
function loadAuthorities(
  db: Db,
  scope: { tenant_id: string; organization_id: string },
  studentId: string,
  recipientRef: string | null,
  now: Date,
): Promise<HandoverAuthority[]> {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const where = {
      ...scope,
      student_id: studentId,
      ...(recipientRef !== null && { recipient_ref: recipientRef }),
    };
    const live = await db.transport_handover_authorities.findMany({
      where: {
        ...where,
        revoked_at: null,
        valid_from: { lte: now },
        OR: [{ valid_to: null }, { valid_to: { gt: now } }],
      },
      take: 1,
    });
    if (live.length > 0 || recipientRef === null) return toAuthorities(live);
    return toAuthorities(
      await db.transport_handover_authorities.findMany({
        where,
        orderBy: [{ valid_from: 'desc' }, { id: 'desc' }],
        take: 1,
      }),
    );
  });
}

/** Custody of the learner by THIS guardian: a link plus a CURRENT authority. */
async function guardianCustodyVerified(
  db: Db,
  ctx: TransportContext,
  organizationId: string,
  studentId: string,
  now: Date,
): Promise<boolean> {
  const guardian = await db.guardians.findFirst({
    where: { tenant_id: ctx.tenantId, user_id: ctx.userId },
    select: { id: true },
  });
  if (!guardian) return false;
  const link = await db.student_guardians.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      student_id: studentId,
      guardian_id: guardian.id,
    },
    select: { id: true },
  });
  if (!link) return false;
  const authorities = await loadAuthorities(
    db,
    schoolScope(ctx.tenantId, organizationId),
    studentId,
    guardian.id,
    now,
  );
  return authorities.some((authority) => isAuthorityCurrent(authority, now));
}

type ActorRoleRows = Awaited<ReturnType<typeof resolveActorRoleRows>>;

const assignmentChanged = () =>
  new ConflictException(
    'Transport assignment changed concurrently; retry the request',
  );

/**
 * Everything FR-003 names, read and decided inside ONE serializable
 * transaction: the trip and its vehicle (capacity), the learner (eligibility),
 * the school policy and the vehicle's evidence, the guardian's custody, the
 * learner's existing seat and the seats in use. A withdrawal, an evidence
 * expiry or a capacity cut that commits mid-request therefore conflicts with
 * this write instead of being read stale before the transaction opened.
 */
function decideAssignment(
  tx: Db,
  ctx: TransportContext,
  rows: ActorRoleRows,
  input: AssignLearnerInput,
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const { trip, vehicle } = await loadTripAndVehicle(
      tx,
      ctx.tenantId,
      input.tripId,
    );
    const organizationId = vehicle.organization_id;
    const isOfficer = scopeCovers(
      scopeFromRoleRowsForCapabilities(rows, TRANSPORT_OFFICER_ROLES),
      organizationId,
    );
    const officerRoles = roleRowsAuthorizingCapabilities(
      rows,
      TRANSPORT_OFFICER_ROLES,
    );
    const guardianRoles = roleRowsAuthorizingCapabilities(rows, [
      UserRole.PARENT,
    ]);
    if (officerRoles.length > 0 && guardianRoles.length === 0 && !isOfficer) {
      throw new NotFoundException('Trip not found');
    }
    const student = await tx.students.findFirst({
      where: {
        id: input.studentId,
        tenant_id: ctx.tenantId,
        organization_id: organizationId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    const now = new Date();
    const policy = await readTransportPolicy(tx, ctx.tenantId);
    const evidence = await loadVehicleEvidence(tx, ctx.tenantId, vehicle);
    const vehicleRecords = evaluateVehicleRecords({
      capacity: vehicle.capacity,
      evidence,
      policy: policy.evidence,
      now,
    });
    const actor = isOfficer
      ? ({ kind: 'officer' } as const)
      : ({
          kind: 'guardian',
          pathEnabled: policy.guardianPathEnabled,
          custodyVerified: await guardianCustodyVerified(
            tx,
            ctx,
            organizationId,
            student.id,
            now,
          ),
        } as const);

    const scope = {
      ...schoolScope(ctx.tenantId, organizationId),
      trip_id: trip.id,
    };
    const existing = await tx.transport_trip_assignments.findFirst({
      where: { ...scope, student_id: student.id },
    });
    const seatsInUse = await tx.transport_trip_assignments.count({
      where: { ...scope, status: 'assigned' },
    });
    const verdict = evaluateAssignment({
      actor,
      consentRef: input.consentRef,
      routePublished: trip.route_version_id !== null,
      // The row THIS intent created is a replay whatever has become of it (a
      // retried create never resurrects a seat an officer ended); any other row
      // holds the seat only while it is 'assigned'.
      alreadyAssigned:
        existing !== null &&
        (existing.status === 'assigned' ||
          existing.intent_id === input.intentId),
      vehicleRecords,
      capacity: { capacity: vehicle.capacity, seatsInUse },
    });
    return { verdict, existing, scope, student };
  });
}

/**
 * FR-003/FR-004: eligibility, current custody and consent, vehicle records,
 * capacity and school scope are decided in ONE serializable transaction with
 * bounded retry, so competing assignments never exceed the vehicle capacity.
 * A guardian reaches this only through verified custody + consent, and the
 * authorization is decided BEFORE a replay is answered; the response names the
 * one assignment and nothing about any other learner. A seat an officer ended
 * can be assigned again (the row is reused under the new intent).
 */
export async function assignLearnerToTrip(
  prisma: PrismaService,
  input: AssignLearnerInput,
  actorUserId: string,
) {
  const ctx = { tenantId: input.tenantId, userId: actorUserId };
  const rows = await resolveActorRoleRows(prisma, ctx.tenantId, ctx.userId);
  if (
    roleRowsAuthorizingCapabilities(rows, TRANSPORT_OFFICER_ROLES).length ===
      0 &&
    roleRowsAuthorizingCapabilities(rows, [UserRole.PARENT]).length === 0
  ) {
    throw refusalException('actor_not_authorized');
  }
  const run = () =>
    requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
      runSerializableTransportTransaction(
        prisma,
        async (tx) => {
          const { verdict, existing, scope, student } = await decideAssignment(
            tx,
            ctx,
            rows,
            input,
          );
          if (verdict.outcome === 'refused')
            throw refusalException(verdict.reason);
          if (verdict.outcome === 'already_assigned') {
            const first = existing as NonNullable<typeof existing>;
            return { assignment: projectAssignmentView(first), replayed: true };
          }
          const reusedIntent = await tx.transport_trip_assignments.findFirst({
            where: { tenant_id: ctx.tenantId, intent_id: input.intentId },
          });
          if (reusedIntent) throw intentConflict();
          const seat = {
            consent_ref: input.consentRef,
            intent_id: input.intentId,
            created_by: ctx.userId,
          };
          let row: {
            id: string;
            trip_id: string;
            student_id: string;
            status: string;
          };
          if (existing) {
            const reassigned = await tx.transport_trip_assignments.updateMany({
              where: { id: existing.id, ...scope, status: { not: 'assigned' } },
              data: {
                ...seat,
                status: 'assigned',
                ended_at: null,
                updated_at: new Date(),
              },
            });
            if (reassigned.count !== 1) throw assignmentChanged();
            row = { ...existing, status: 'assigned' };
          } else {
            row = await tx.transport_trip_assignments.create({
              data: { ...scope, student_id: student.id, ...seat },
            });
          }
          await auditTransport(
            tx,
            ctx,
            existing
              ? 'transport.assignment.reassigned'
              : 'transport.assignment.created',
            { type: 'transport_trip_assignment', id: row.id },
            { trip_id: scope.trip_id, student_id: student.id },
          );
          return { assignment: projectAssignmentView(row), replayed: false };
        },
        CONTENDED_SERIALIZABLE_ATTEMPTS,
      ),
    );
  try {
    return await withDenialAudit(prisma, ctx, 'assignment', run);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // A concurrent writer with the same learner/intent won: return its row. A
    // collision on the intent alone (another learner) has no such row - that is
    // a request id reused for a different request.
    const winner = await requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
      prisma.transport_trip_assignments.findFirst({
        where: {
          tenant_id: ctx.tenantId,
          trip_id: input.tripId,
          student_id: input.studentId,
        },
      }),
    );
    return {
      assignment: projectAssignmentView(orConflict(winner)),
      replayed: true,
    };
  }
}

/** The locked seat row (raw: Prisma has no row lock) the end operation works from. */
interface LockedSeat {
  id: string;
  organization_id: string;
  trip_id: string;
  student_id: string;
  status: string;
}

/**
 * An officer ends a learner's seat on a trip. The seat is locked first - the
 * very row lock the custody trigger takes - so a boarding cannot commit
 * between the custody read and the end, and the end is refused while the
 * learner is on board (custody must first be handed over or resolved). Ending
 * a seat that is already ended returns it unchanged. A foreign seat is a 404.
 */
export function endTripAssignment(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  assignmentId: string,
) {
  const ctx = { tenantId, userId: actorUserId };
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const scope = await resolveTransportOrganizationScope(
      prisma,
      tenantId,
      actorUserId,
      TRANSPORT_OFFICER_ROLES,
    );
    return withDenialAudit(prisma, ctx, 'assignment', () =>
      prisma.$transaction(async (tx) => {
        const [seat] = await tx.$queryRaw<LockedSeat[]>(
          Prisma.sql`SELECT id, organization_id, trip_id, student_id, status FROM public.transport_trip_assignments WHERE id = ${assignmentId}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE`,
        );
        if (!seat || !scopeCovers(scope, seat.organization_id)) {
          throw new NotFoundException('Assignment not found');
        }
        const events = await tx.transport_custody_events.findMany({
          where: {
            ...schoolScope(tenantId, seat.organization_id),
            trip_id: seat.trip_id,
            student_id: seat.student_id,
          },
          select: { kind: true },
          take: CUSTODY_EVENTS_PER_LEARNER,
        });
        const verdict = evaluateAssignmentEnd({
          status: seat.status,
          state: deriveCustodyState({
            assigned: true,
            events: events.map((event) => ({
              kind: event.kind as CustodyEventKind,
            })),
          }),
        });
        if (verdict.outcome === 'refused') {
          throw refusalException(verdict.reason);
        }
        const ended = verdict.outcome === 'end';
        if (ended) {
          const now = new Date();
          await tx.transport_trip_assignments.updateMany({
            where: {
              id: seat.id,
              ...schoolScope(tenantId, seat.organization_id),
              status: 'assigned',
            },
            data: { status: 'ended', ended_at: now, updated_at: now },
          });
          await auditTransport(
            tx,
            ctx,
            'transport.assignment.ended',
            { type: 'transport_trip_assignment', id: seat.id },
            { trip_id: seat.trip_id, student_id: seat.student_id },
          );
        }
        return {
          assignment: projectAssignmentView({
            ...seat,
            status: ended ? 'ended' : seat.status,
          }),
          ended,
        };
      }),
    );
  });
}

/**
 * The withdrawal cascade (CLAUDE.md: soft-delete releases ACTIVE memberships,
 * history is retained): the seats a leaving learner holds on trips end with
 * the other memberships, in the caller's transaction. A deployment that does
 * not carry the transport tables yet has no seats to end - and a missing-table
 * error inside the caller's transaction would abort it - so the table's
 * existence is probed first rather than caught afterwards.
 */
export async function endLearnerTripAssignments(
  tx: Db,
  tenantId: string,
  studentId: string,
  now: Date,
): Promise<number> {
  const [probe] = await tx.$queryRaw<Array<{ present: boolean }>>(
    Prisma.sql`SELECT to_regclass('public.transport_trip_assignments') IS NOT NULL AS present`,
  );
  if (!probe?.present) return 0;
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const ended = await tx.transport_trip_assignments.updateMany({
      where: { tenant_id: tenantId, student_id: studentId, status: 'assigned' },
      data: { status: 'ended', ended_at: now, updated_at: now },
    });
    return ended.count;
  });
}

// -------------------------------------------------------------------- custody

export interface BoardingInput {
  event_id: string;
  student_id: string;
  captured_at: string;
  location_present?: boolean;
  stop_label?: string;
}
export interface AlightingInput extends BoardingInput {
  outcome: 'confirmed' | 'uncertain';
  recipient_ref?: string;
  verification_ref?: string;
  /** Accepted only to be ignored: a phone number never authorizes release. */
  recipient_phone?: string;
}
export interface HandoverResolutionInput {
  resolution_id: string;
  reason: string;
  verification_ref: string;
  recipient_ref?: string;
}

const toAuthorities = (
  rows: Pick<
    transport_handover_authorities,
    'recipient_ref' | 'valid_from' | 'valid_to' | 'revoked_at'
  >[],
): HandoverAuthority[] =>
  rows.map((row) => ({
    recipientRef: row.recipient_ref,
    validFrom: row.valid_from,
    validTo: row.valid_to,
    revokedAt: row.revoked_at,
  }));

const eventView = (row: CustodyRow) => ({
  id: row.id,
  tripId: row.trip_id,
  studentId: row.student_id,
  kind: row.kind as CustodyEventKind,
  capturedAt: row.captured_at,
  ...(row.resolves_event_id && {
    resolvesEventId: row.resolves_event_id,
  }),
});

export async function runTransportOperation<T>(
  prisma: PrismaService,
  userId: string,
  operation: CustodyOperation,
  work: (ctx: TransportContext) => Promise<T>,
): Promise<T> {
  return guardOutage(operation, async () => {
    const ctx = { tenantId: await resolveActorTenant(prisma, userId), userId };
    return withDenialAudit(prisma, ctx, operation, () => work(ctx));
  });
}

/**
 * A learner has at most four events per trip - one boarded, one alighted, one
 * uncertain and one resolution - because partial unique indexes bound each
 * kind, so this read is complete by construction, never a prefix.
 */
const CUSTODY_EVENTS_PER_LEARNER = 4;

function loadLearnerState(
  db: Db,
  ctx: TransportContext,
  access: TripAccess,
  studentId: string,
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const base = schoolScope(ctx.tenantId, access.organizationId);
    const [assignment, events] = await Promise.all([
      db.transport_trip_assignments.findFirst({
        where: {
          ...base,
          trip_id: access.trip.id,
          student_id: studentId,
          status: 'assigned',
        },
        select: { id: true },
      }),
      db.transport_custody_events.findMany({
        where: { ...base, trip_id: access.trip.id, student_id: studentId },
        orderBy: { captured_at: 'asc' },
        take: CUSTODY_EVENTS_PER_LEARNER,
      }),
    ]);
    return {
      events,
      state: deriveCustodyState({
        assigned: assignment !== null,
        events: events.map((event) => ({
          kind: event.kind as CustodyEventKind,
        })),
      }),
    };
  });
}

/** A prior event under this client id is the same intent; reuse elsewhere is a conflict. */
function findEventReplay(
  db: Db,
  ctx: TransportContext,
  access: TripAccess,
  eventId: string,
  studentId: string,
  kinds: readonly CustodyEventKind[],
  expected: ReplayPayload = {},
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const prior = await db.transport_custody_events.findFirst({
      where: { tenant_id: ctx.tenantId, id: eventId },
    });
    if (!prior) return null;
    const same =
      prior.organization_id === access.organizationId &&
      prior.trip_id === access.trip.id &&
      prior.student_id === studentId &&
      kinds.includes(prior.kind as CustodyEventKind) &&
      replayPayloadMatches(prior, expected);
    if (!same) throw intentConflict();
    return prior;
  });
}

interface CustodyEventData {
  id: string;
  studentId: string;
  kind: CustodyEventKind;
  capturedAt: string;
  locationPresent?: boolean;
  stopLabel?: string;
  recipientRef?: string | null;
  verificationRef?: string | null;
  resolvesEventId?: string | null;
  reason?: string | null;
}

/**
 * An append that lost a race for this learner and trip - to a duplicate (a
 * unique index) or to a conflicting custody change (the transition trigger,
 * check violation 23514). The operation re-reads and re-decides once.
 */
class LostRace {
  constructor(readonly error: unknown) {}
}

/**
 * The transition trigger's refusal surfaces through Prisma 7 + adapter-pg as a
 * PrismaClientKnownRequestError (P2039) whose driver cause carries the
 * PostgreSQL SQLSTATE; the code alone is not stable, the cause is.
 */
export function isTransitionRefusal(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  const cause = (
    error.meta?.driverAdapterError as
      { cause?: { originalCode?: unknown } } | undefined
  )?.cause;
  return cause?.originalCode === '23514';
}

/**
 * Run one decide-and-append pass; when its append loses a race, run it ONCE
 * more against the committed result. The second pass answers from the winner:
 * a replay or duplicate returns the recorded event, a conflicting outcome is
 * refused with its typed reason, a reused id is an intent conflict. Losing
 * twice is a real fault (never a silent success) and rethrows the cause.
 */
export async function settleLostRace<T>(
  attempt: () => Promise<T | LostRace>,
): Promise<T> {
  const first = await attempt();
  if (!(first instanceof LostRace)) return first;
  const second = await attempt();
  if (second instanceof LostRace) throw second.error;
  return second;
}

/** The open-uncertain signal: raised when a handover is reported, cleared by a human. */
export const OPEN_UNCERTAIN_SIGNAL = 'transport_uncertain_handover_open';

/** Append one custody event + its audit row; a LostRace when a concurrent writer won. */
function appendCustodyEvent(
  prisma: PrismaService,
  ctx: TransportContext,
  access: TripAccess,
  event: CustodyEventData,
): Promise<CustodyRow | LostRace> {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const locationPresent = event.locationPresent === true;
    try {
      const row = await prisma.$transaction(async (tx) => {
        const created = await tx.transport_custody_events.create({
          data: {
            id: event.id,
            tenant_id: ctx.tenantId,
            organization_id: access.organizationId,
            trip_id: access.trip.id,
            student_id: event.studentId,
            kind: event.kind,
            recorded_by: ctx.userId,
            recipient_ref: event.recipientRef ?? null,
            verification_ref: event.verificationRef ?? null,
            resolves_event_id: event.resolvesEventId ?? null,
            reason: event.reason ?? null,
            captured_at: new Date(event.capturedAt),
            location_present: locationPresent,
            stop_label: locationPresent ? (event.stopLabel ?? null) : null,
          },
        });
        await auditTransport(
          tx,
          ctx,
          `transport.custody.${event.kind}`,
          { type: 'transport_custody_event', id: created.id },
          { trip_id: access.trip.id, student_id: event.studentId },
        );
        return created;
      });
      if (row.kind === 'uncertain') {
        recordTransportSignal(OPEN_UNCERTAIN_SIGNAL, 'raised');
      } else if (row.kind === 'uncertain_resolved') {
        recordTransportSignal(OPEN_UNCERTAIN_SIGNAL, 'cleared');
      }
      return row;
    } catch (error) {
      if (isUniqueViolation(error) || isTransitionRefusal(error)) {
        return new LostRace(error);
      }
      throw error;
    }
  });
}

/**
 * The handover record of a learner in its derived state: an unresolved
 * uncertain event while uncertain, else the release or its resolution.
 */
const terminalEvent = (events: CustodyRow[], state: CustodyState): CustodyRow =>
  events.find((event) =>
    state === 'uncertain'
      ? event.kind === 'uncertain'
      : event.kind === 'alighted' || event.kind === 'uncertain_resolved',
  ) as CustodyRow;

const boardingView = (row: CustodyRow, duplicate: boolean) => ({
  event: eventView(row),
  duplicate,
  physicalHeadcountRequired: true as const,
  headcountPrompt: TRANSPORT_COPY.headcountPrompt,
});

const alightingView = (row: CustodyRow, duplicate: boolean) => ({
  event: eventView(row),
  state:
    row.kind === 'uncertain' ? ('uncertain' as const) : ('alighted' as const),
  duplicate,
  message: row.kind === 'uncertain' ? TRANSPORT_COPY.handoverUnconfirmed : null,
});

function boardOnce(
  prisma: PrismaService,
  ctx: TransportContext,
  access: TripAccess,
  dto: BoardingInput,
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const replay = await findEventReplay(
      prisma,
      ctx,
      access,
      dto.event_id,
      dto.student_id,
      ['boarded'],
      {
        captured_at: new Date(dto.captured_at),
        ...storedLocation(dto.location_present, dto.stop_label),
      },
    );
    if (replay) return boardingView(replay, true);
    const now = new Date();
    const custody = await loadLearnerState(prisma, ctx, access, dto.student_id);
    // Pickup authority only matters for a learner who has not boarded yet.
    const authorities =
      custody.state === 'assigned'
        ? await loadAuthorities(
            prisma,
            schoolScope(ctx.tenantId, access.organizationId),
            dto.student_id,
            null,
            now,
          )
        : [];
    const verdict = reconcileBoardingCapture({
      state: custody.state,
      authorities,
      now,
    });
    if (verdict.outcome === 'refused') throw refusalException(verdict.reason);
    if (verdict.outcome === 'duplicate') {
      recordTransportSignal('transport_board_duplicate_total');
      // A boarded event exists whenever the state is past `assigned`: the
      // transition trigger refuses every later event without one.
      const recorded = custody.events.find((event) => event.kind === 'boarded');
      return boardingView(recorded as CustodyRow, true);
    }
    const row = await appendCustodyEvent(prisma, ctx, access, {
      id: dto.event_id,
      studentId: dto.student_id,
      kind: 'boarded',
      capturedAt: dto.captured_at,
      locationPresent: dto.location_present,
      stopLabel: dto.stop_label,
    });
    return row instanceof LostRace ? row : boardingView(row, false);
  });
}

/** FR-005/FR-006/FR-007: boarding is its own transition against the current trip. */
export function recordBoarding(
  prisma: PrismaService,
  userId: string,
  tripId: string,
  dto: BoardingInput,
) {
  return runTransportOperation(prisma, userId, 'board', async (ctx) => {
    const access = await resolveTripAccess(prisma, ctx, tripId);
    return settleLostRace(() => boardOnce(prisma, ctx, access, dto));
  });
}

function alightOnce(
  prisma: PrismaService,
  ctx: TransportContext,
  access: TripAccess,
  dto: AlightingInput,
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const replay = await findEventReplay(
      prisma,
      ctx,
      access,
      dto.event_id,
      dto.student_id,
      ['alighted', 'uncertain'],
      {
        captured_at: new Date(dto.captured_at),
        recipient_ref: dto.recipient_ref ?? null,
        verification_ref: dto.verification_ref ?? null,
        ...storedLocation(dto.location_present, dto.stop_label),
      },
    );
    if (replay) return alightingView(replay, true);
    const now = new Date();
    const custody = await loadLearnerState(prisma, ctx, access, dto.student_id);
    // Only a boarded learner and a named recipient are judged against authority.
    const authorities =
      custody.state === 'boarded' && dto.recipient_ref
        ? await loadAuthorities(
            prisma,
            schoolScope(ctx.tenantId, access.organizationId),
            dto.student_id,
            dto.recipient_ref,
            now,
          )
        : [];
    const verdict = evaluateAlighting({
      state: custody.state,
      outcome: dto.outcome,
      recipient: {
        ref: dto.recipient_ref ?? null,
        verificationRef: dto.verification_ref ?? null,
        phoneNumber: dto.recipient_phone ?? null,
      },
      authorities,
      now,
    });
    if (verdict.outcome === 'refused') throw refusalException(verdict.reason);
    if (verdict.outcome === 'duplicate') {
      return alightingView(terminalEvent(custody.events, custody.state), true);
    }
    const row = await appendCustodyEvent(prisma, ctx, access, {
      id: dto.event_id,
      studentId: dto.student_id,
      kind: verdict.outcome === 'uncertain' ? 'uncertain' : 'alighted',
      capturedAt: dto.captured_at,
      locationPresent: dto.location_present,
      stopLabel: dto.stop_label,
      recipientRef: dto.recipient_ref,
      verificationRef: dto.verification_ref,
    });
    return row instanceof LostRace ? row : alightingView(row, false);
  });
}

/** FR-001/FR-002: release needs a verified recipient on a current authority. */
export function recordAlighting(
  prisma: PrismaService,
  userId: string,
  tripId: string,
  dto: AlightingInput,
) {
  return runTransportOperation(prisma, userId, 'alight', async (ctx) => {
    const access = await resolveTripAccess(prisma, ctx, tripId);
    return settleLostRace(() => alightOnce(prisma, ctx, access, dto));
  });
}

function resolveOnce(
  prisma: PrismaService,
  ctx: TransportContext,
  access: TripAccess,
  eventId: string,
  dto: HandoverResolutionInput,
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const base = {
      ...schoolScope(ctx.tenantId, access.organizationId),
      trip_id: access.trip.id,
    };
    const uncertain = await prisma.transport_custody_events.findFirst({
      where: { ...base, id: eventId, kind: 'uncertain' },
    });
    if (!uncertain) throw new NotFoundException('Handover event not found');
    const replay = await findEventReplay(
      prisma,
      ctx,
      access,
      dto.resolution_id,
      uncertain.student_id,
      ['uncertain_resolved'],
      {
        recipient_ref: dto.recipient_ref ?? null,
        verification_ref: dto.verification_ref ?? null,
        reason: dto.reason ?? null,
      },
    );
    if (replay) return resolutionView(replay, true);
    const resolved = await prisma.transport_custody_events.findFirst({
      where: {
        ...base,
        resolves_event_id: eventId,
        kind: 'uncertain_resolved',
      },
    });
    const custody = await loadLearnerState(
      prisma,
      ctx,
      access,
      uncertain.student_id,
    );
    const verdict = evaluateHandoverResolution({
      state: custody.state,
      actorUserId: ctx.userId,
      recordedBy: uncertain.recorded_by,
      actorIsOfficer: access.kind === 'officer',
      reason: dto.reason ?? null,
      verificationRef: dto.verification_ref ?? null,
      alreadyResolved: resolved !== null,
    });
    if (verdict.outcome === 'refused') throw refusalException(verdict.reason);
    if (verdict.outcome === 'duplicate') {
      return resolutionView(resolved as CustodyRow, true);
    }
    const row = await appendCustodyEvent(prisma, ctx, access, {
      id: dto.resolution_id,
      studentId: uncertain.student_id,
      kind: 'uncertain_resolved',
      capturedAt: new Date().toISOString(),
      recipientRef: dto.recipient_ref,
      verificationRef: dto.verification_ref,
      resolvesEventId: eventId,
      reason: dto.reason,
    });
    return row instanceof LostRace ? row : resolutionView(row, false);
  });
}

/**
 * FR-002 / O-38-6: an uncertain handover is cleared only by a named officer
 * other than its recorder, by APPENDING a resolution event with a reason and
 * the verification reference. The uncertain event is never edited or deleted.
 */
export function resolveHandover(
  prisma: PrismaService,
  userId: string,
  tripId: string,
  eventId: string,
  dto: HandoverResolutionInput,
) {
  return runTransportOperation(prisma, userId, 'alight', async (ctx) => {
    const access = await resolveTripAccess(prisma, ctx, tripId);
    return settleLostRace(() => resolveOnce(prisma, ctx, access, eventId, dto));
  });
}

const resolutionView = (row: CustodyRow, duplicate: boolean) => ({
  event: eventView(row),
  state: 'alighted' as const,
  duplicate,
});

type ManifestStudent = Prisma.studentsGetPayload<{
  select: typeof STUDENT_IDENTITY_SELECT;
}>;

/** Pure: the learners with their derived custody state, and the per-state counts. */
function summariseManifest(
  students: readonly ManifestStudent[],
  events: ReadonlyArray<{ student_id: string; kind: string }>,
) {
  const learners = students.map((student) => ({
    studentId: student.id,
    name:
      student.profiles?.full_name ??
      `${student.first_name} ${student.last_name}`,
    admissionNumber: student.admission_number,
    state: deriveCustodyState({
      assigned: true,
      events: events
        .filter((event) => event.student_id === student.id)
        .map((event) => ({ kind: event.kind as CustodyEventKind })),
    }),
  }));
  const count = (state: string) =>
    learners.filter((learner) => learner.state === state).length;
  return {
    learners,
    counts: {
      total: learners.length,
      assigned: count('assigned'),
      boarded: count('boarded'),
      alighted: count('alighted'),
      uncertain: count('uncertain'),
    },
  };
}

/** A trip manifest is complete or rejected; a silent prefix would make every count a lie. */
const MANIFEST_LIMIT = 200;
const MANIFEST_EVENT_LIMIT = 1000;
const manifestTooLarge = () =>
  new PayloadTooLargeException('This trip manifest is too large to serve');

/** US-38.4/5: the operator's minimum manifest; counts, never "all aboard". */
export async function getManifest(
  prisma: PrismaService,
  userId: string,
  tripId: string,
) {
  const ctx = { tenantId: await resolveActorTenant(prisma, userId), userId };
  const access = await resolveTripAccess(prisma, ctx, tripId);
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const base = schoolScope(ctx.tenantId, access.organizationId);
    const assigned = await prisma.transport_trip_assignments.findMany({
      where: { ...base, trip_id: access.trip.id, status: 'assigned' },
      select: { student_id: true },
      orderBy: { created_at: 'asc' },
      take: MANIFEST_LIMIT + 1,
    });
    if (assigned.length >= MANIFEST_LIMIT + 1) throw manifestTooLarge();
    const students = await prisma.students.findMany({
      where: {
        id: { in: assigned.map((row) => row.student_id) },
        ...base,
        deleted_at: null,
      },
      select: STUDENT_IDENTITY_SELECT,
      take: MANIFEST_LIMIT + 1,
    });
    if (students.length >= MANIFEST_LIMIT + 1) throw manifestTooLarge();
    const events = await prisma.transport_custody_events.findMany({
      where: { ...base, trip_id: access.trip.id },
      select: { student_id: true, kind: true },
      take: MANIFEST_EVENT_LIMIT + 1,
    });
    if (events.length >= MANIFEST_EVENT_LIMIT + 1) throw manifestTooLarge();
    const { learners, counts } = summariseManifest(students, events);
    await auditTransport(
      prisma,
      ctx,
      'transport.manifest.read',
      { type: 'transport_trip', id: access.trip.id },
      { learners: counts.total },
    );
    return {
      tripId: access.trip.id,
      tripDate: access.trip.trip_date,
      learners,
      counts,
      progressText: formatRecordedProgress(
        counts.total - counts.assigned,
        counts.total,
      ),
      physicalHeadcountRequired: true as const,
      headcountPrompt: TRANSPORT_COPY.headcountPrompt,
      overCapacity: counts.total > access.vehicle.capacity,
    };
  });
}

/** The trips service inherits the custody operations to stay under its line cap. */
export abstract class TransportCustodyOperations {
  protected constructor(protected readonly prisma: PrismaService) {}

  recordBoarding(userId: string, tripId: string, dto: BoardingInput) {
    return recordBoarding(this.prisma, userId, tripId, dto);
  }

  recordAlighting(userId: string, tripId: string, dto: AlightingInput) {
    return recordAlighting(this.prisma, userId, tripId, dto);
  }

  resolveHandover(
    userId: string,
    tripId: string,
    eventId: string,
    dto: HandoverResolutionInput,
  ) {
    return resolveHandover(this.prisma, userId, tripId, eventId, dto);
  }

  getManifest(userId: string, tripId: string) {
    return getManifest(this.prisma, userId, tripId);
  }
}

// --------------------------------------------------------------- route versions

const clock = (time: Date | null): string | null =>
  time ? time.toISOString().slice(11, 16) : null;

function toStopInputs(rows: route_stops[]): RouteStopInput[] {
  return rows.map((row) => ({
    order: row.stop_order,
    label: row.stop_name,
    pickupTime: clock(row.pickup_time),
    dropoffTime: clock(row.dropoff_time),
    locationDescription: row.location_description,
  }));
}

/** A route is published or previewed whole; more stops than this is rejected, never truncated. */
const STOP_LIMIT = 100;
const STOP_QUERY = (tenantId: string, routeId: string) =>
  ({
    where: { route_id: routeId, transport_routes: { tenant_id: tenantId } },
    orderBy: { stop_order: 'asc' },
  }) satisfies Prisma.route_stopsFindManyArgs;
const tooManyStops = () =>
  new BadRequestException(`A route may have at most ${STOP_LIMIT} stops`);

async function loadOfficerRoute(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  routeId: string,
) {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    TRANSPORT_OFFICER_ROLES,
  );
  const route = await prisma.transport_routes.findFirst({
    where: {
      id: routeId,
      tenant_id: tenantId,
      ...transportOrganizationWhere(scope),
    },
    select: { id: true, organization_id: true },
  });
  if (!route) throw new NotFoundException('Route not found');
  return route;
}

const versionView = (row: transport_route_versions, replayed: boolean) => ({
  ...projectPublishedRoute({
    routeId: row.route_id,
    version: row.version,
    publishedAt: row.published_at,
    stops: parseStoredStops(row.stops),
  }),
  replayed,
});

/**
 * FR-011/FR-012: publishing snapshots the route's stops and times (nothing
 * else) as the next immutable version. Trips already scheduled keep the
 * version they reference; a replay returns the first result.
 */
export async function publishRouteVersion(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  routeId: string,
  intentId: string,
) {
  const route = await loadOfficerRoute(prisma, tenantId, actorUserId, routeId);
  const ctx = { tenantId, userId: actorUserId };
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    try {
      return await runSerializableTransportTransaction(
        prisma,
        async (tx) => {
          await tx.$queryRaw(
            Prisma.sql`SELECT id FROM public.transport_routes WHERE id = ${routeId}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE`,
          );
          const replay = await tx.transport_route_versions.findFirst({
            where: { tenant_id: tenantId, intent_id: intentId },
          });
          if (replay) {
            if (replay.route_id !== routeId) throw intentConflict();
            return versionView(replay, true);
          }
          const stopRows = await tx.route_stops.findMany({
            ...STOP_QUERY(tenantId, routeId),
            take: STOP_LIMIT + 1,
          });
          if (stopRows.length >= STOP_LIMIT + 1) throw tooManyStops();
          if (stopRows.length === 0) {
            throw new BadRequestException('Route has no stops to publish');
          }
          const latest = await tx.transport_route_versions.findFirst({
            where: { tenant_id: tenantId, route_id: routeId },
            orderBy: { version: 'desc' },
            select: { version: true },
          });
          const version = nextRouteVersion(latest ? [latest.version] : []);
          const { stops } = projectPublishedRoute({
            routeId,
            version,
            publishedAt: new Date(),
            stops: toStopInputs(stopRows),
          });
          const row = await tx.transport_route_versions.create({
            data: {
              tenant_id: tenantId,
              organization_id: route.organization_id,
              route_id: routeId,
              version,
              stops: stopsToJson(stops),
              published_by: actorUserId,
              intent_id: intentId,
            },
          });
          await auditTransport(
            tx,
            ctx,
            'transport.route.published',
            { type: 'transport_route_version', id: row.id },
            { route_id: routeId, version },
          );
          return versionView(row, false);
        },
        CONTENDED_SERIALIZABLE_ATTEMPTS,
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await prisma.transport_route_versions.findFirst({
        where: { tenant_id: tenantId, intent_id: intentId },
      });
      if (!winner || winner.route_id !== routeId) throw intentConflict();
      return versionView(winner, true);
    }
  });
}

export interface RouteVersionQuery {
  limit?: number;
  before_version?: number;
}

/** Version history (newest first) plus the minimum draft projection. */
export async function listRouteVersions(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  routeId: string,
  query: RouteVersionQuery = {},
) {
  const route = await loadOfficerRoute(prisma, tenantId, actorUserId, routeId);
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const [rows, draftRows] = await Promise.all([
      prisma.transport_route_versions.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: route.organization_id,
          route_id: routeId,
          ...(query.before_version && {
            version: { lt: query.before_version },
          }),
        },
        orderBy: { version: 'desc' },
        take: limit + 1,
      }),
      prisma.route_stops.findMany({
        ...STOP_QUERY(tenantId, routeId),
        take: STOP_LIMIT + 1,
      }),
    ]);
    if (draftRows.length >= STOP_LIMIT + 1) throw tooManyStops();
    const page = rows.slice(0, limit);
    return {
      data: page.map((row) => versionView(row, false)),
      meta: {
        limit,
        nextBeforeVersion:
          rows.length > limit ? page[page.length - 1].version : null,
      },
      draft: projectDraftRoute({ routeId, stops: toStopInputs(draftRows) }),
    };
  });
}

/** Latest published version of a route, or null while it is only a draft. */
export function latestPublishedVersion(
  db: Db,
  tenantId: string,
  routeId: string,
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
    db.transport_route_versions.findFirst({
      where: { tenant_id: tenantId, route_id: routeId },
      orderBy: { version: 'desc' },
      select: { id: true, version: true },
    }),
  );
}

/**
 * FR-011: a route that was never published is a draft and enrolls no rider.
 * Every path that seats a learner on a route - the trip assignment and the
 * legacy route assignment alike - refuses a draft with this one reason.
 */
export async function assertRoutePublished(
  db: Db,
  tenantId: string,
  routeId: string,
): Promise<void> {
  if ((await latestPublishedVersion(db, tenantId, routeId)) === null) {
    throw refusalException('route_not_published');
  }
}

/**
 * FR-012: a trip scheduled on a route version keeps that route. Re-pointing it
 * at another route is refused with a typed 409 (the database trigger would
 * otherwise answer an opaque check violation).
 */
export async function assertTripRouteUnpinned(
  db: Db,
  tenantId: string,
  tripId: string,
): Promise<void> {
  const pinned = await requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
    db.transport_trips.findFirst({
      where: { id: tripId, tenant_id: tenantId },
      select: { route_version_id: true },
    }),
  );
  if (pinned?.route_version_id) {
    throw new ConflictException({
      code: 'TRANSPORT.TRIP.ROUTE_VERSION_PINNED',
      message: 'This trip was scheduled on a published route version.',
    });
  }
}

// ------------------------------------------------------------------ incidents

export interface IncidentInput {
  id: string;
  trip_id: string;
  kind: string;
  captured_at: string;
  summary?: string;
  student_id?: string;
  location_present?: boolean;
  stop_label?: string;
}
export interface EscalationInput {
  intent_id: string;
  authority_class: string;
  reason: string;
}

/** The report as stored: a report, never a finding; no text in the projection. */
const incidentView = (row: transport_incidents) => {
  const report = classifyIncident({
    kind: row.kind,
    locationPresent: row.location_present,
    stopLabel: row.stop_label,
    studentId: null,
    summary: null,
  });
  return {
    id: row.id,
    tripId: row.trip_id,
    kind: report.kind,
    recordKind: report.recordKind,
    isFinding: report.isFinding,
    safetyStatus: report.safetyStatus,
    outboundContact: report.outboundContact,
    escalationState: row.escalation_state,
    location: report.location,
    capturedAt: row.captured_at,
  };
};

/** A prior report under this id is the same intent only for the same trip and school. */
const incidentReplay = (
  prior: transport_incidents,
  access: TripAccess,
  expected: ReplayPayload,
) => {
  if (
    prior.trip_id !== access.trip.id ||
    prior.organization_id !== access.organizationId ||
    !replayPayloadMatches(prior, expected)
  ) {
    throw intentConflict();
  }
  return { incident: incidentView(prior), duplicate: true };
};

/**
 * FR-009/FR-010: store a REPORT with minimum location and child data. It is
 * not a finding or a confirmed safety status, and recording it never contacts
 * police or any external party. A replay returns the stored report.
 */
export function recordIncident(
  prisma: PrismaService,
  userId: string,
  dto: IncidentInput,
) {
  return runTransportOperation(prisma, userId, 'incident', (ctx) =>
    requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
      const access = await resolveTripAccess(prisma, ctx, dto.trip_id);
      const scope = schoolScope(ctx.tenantId, access.organizationId);
      const report = classifyIncident({
        kind: dto.kind,
        locationPresent: dto.location_present === true,
        stopLabel: dto.stop_label ?? null,
        studentId: dto.student_id ?? null,
        summary: dto.summary ?? null,
      });
      const expected: ReplayPayload = {
        kind: report.kind,
        student_id: report.studentId,
        summary: report.summary,
        location_present: report.location.present,
        stop_label: report.location.label,
        captured_at: new Date(dto.captured_at),
      };
      const prior = await prisma.transport_incidents.findFirst({
        where: { tenant_id: ctx.tenantId, id: dto.id },
      });
      if (prior) return incidentReplay(prior, access, expected);
      if (dto.student_id) {
        const learner = await prisma.students.findFirst({
          where: { id: dto.student_id, ...scope, deleted_at: null },
          select: { id: true },
        });
        if (!learner) throw new NotFoundException('Student not found');
      }
      try {
        const row = await prisma.$transaction(async (tx) => {
          const created = await tx.transport_incidents.create({
            data: {
              id: dto.id,
              ...scope,
              trip_id: access.trip.id,
              student_id: report.studentId,
              kind: report.kind,
              summary: report.summary,
              location_present: report.location.present,
              stop_label: report.location.label,
              escalation_state: report.escalationState,
              recorded_by: ctx.userId,
              captured_at: new Date(dto.captured_at),
            },
          });
          await auditTransport(
            tx,
            ctx,
            'transport.incident.recorded',
            { type: 'transport_incident', id: created.id },
            { trip_id: access.trip.id },
          );
          return created;
        });
        return { incident: incidentView(row), duplicate: false };
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // A concurrent twin won: answer from its row, under the same checks.
        const winner = await prisma.transport_incidents.findFirst({
          where: { tenant_id: ctx.tenantId, id: dto.id },
        });
        return incidentReplay(orConflict(winner), access, expected);
      }
    }),
  );
}

const INCIDENT_LIST_SELECT = {
  id: true,
  trip_id: true,
  kind: true,
  escalation_state: true,
  location_present: true,
  stop_label: true,
  captured_at: true,
} satisfies Prisma.transport_incidentsSelect;

const encodeCursor = (row: { id: string; captured_at: Date }) =>
  Buffer.from(
    JSON.stringify({ c: row.captured_at.toISOString(), i: row.id }),
  ).toString('base64url');

function decodeCursor(raw?: string): { capturedAt: Date; id: string } | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(
      Buffer.from(raw, 'base64url').toString('utf8'),
    );
    const { c, i } = value as { c?: unknown; i?: unknown };
    const capturedAt = new Date(typeof c === 'string' ? c : Number.NaN);
    return typeof i === 'string' && !Number.isNaN(capturedAt.getTime())
      ? { capturedAt, id: i }
      : null;
  } catch {
    return null;
  }
}

/** Minimum fields, no incident text; officers by school, drivers by their own reports. */
export async function listIncidents(
  prisma: PrismaService,
  userId: string,
  query: { limit?: number; after?: string } = {},
) {
  const tenantId = await resolveActorTenant(prisma, userId);
  const roles = await resolveActorRoleRows(prisma, tenantId, userId);
  const officer = scopeFromRoleRowsForCapabilities(
    roles,
    TRANSPORT_OFFICER_ROLES,
  );
  const isOfficer = officer.tenantWide || officer.organizationIds.length > 0;
  const isDriver =
    roleRowsAuthorizingCapabilities(roles, [UserRole.DRIVER]).length > 0;
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  if (!isOfficer && !isDriver)
    return { data: [], meta: { limit, nextCursor: null } };
  const cursor = decodeCursor(query.after);
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const rows = await prisma.transport_incidents.findMany({
      where: {
        tenant_id: tenantId,
        ...(isOfficer
          ? transportOrganizationWhere(officer)
          : { recorded_by: userId }),
        ...(cursor && {
          OR: [
            { captured_at: { lt: cursor.capturedAt } },
            { captured_at: cursor.capturedAt, id: { lt: cursor.id } },
          ],
        }),
      },
      select: INCIDENT_LIST_SELECT,
      orderBy: [{ captured_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map((row) => ({
        id: row.id,
        tripId: row.trip_id,
        kind: row.kind,
        escalationState: row.escalation_state,
        location: { present: row.location_present, label: row.stop_label },
        capturedAt: row.captured_at,
      })),
      meta: {
        limit,
        nextCursor:
          rows.length > limit ? encodeCursor(page[page.length - 1]) : null,
      },
    };
  });
}

/**
 * The escalation of an incident: by this intent id (which must belong to this
 * incident) or, failing that, the one that already exists for the incident.
 * An incident is escalated once; the table enforces it with a unique key.
 */
function findEscalation(
  prisma: PrismaService,
  tenantId: string,
  incidentId: string,
  intentId: string,
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const byIntent = await prisma.transport_incident_escalations.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    if (byIntent && byIntent.incident_id !== incidentId) throw intentConflict();
    return (
      byIntent ??
      prisma.transport_incident_escalations.findFirst({
        where: { tenant_id: tenantId, incident_id: incidentId },
      })
    );
  });
}

/**
 * A named officer other than the recorder escalates, as a separate human act:
 * who, to which authority class, when and why are appended; the incident only
 * moves none -> escalated. The server makes no outbound call.
 */
export function escalateIncident(
  prisma: PrismaService,
  userId: string,
  incidentId: string,
  dto: EscalationInput,
) {
  return runTransportOperation(prisma, userId, 'incident', (ctx) =>
    requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
      const incident = await prisma.transport_incidents.findFirst({
        where: { id: incidentId, tenant_id: ctx.tenantId },
      });
      if (!incident) throw new NotFoundException('Incident not found');
      const access = await resolveTripAccess(prisma, ctx, incident.trip_id);
      const scope = schoolScope(ctx.tenantId, access.organizationId);
      const first = await findEscalation(
        prisma,
        ctx.tenantId,
        incident.id,
        dto.intent_id,
      );
      const verdict = evaluateIncidentEscalation({
        actorUserId: ctx.userId,
        recordedBy: incident.recorded_by,
        actorIsOfficer: access.kind === 'officer',
        alreadyEscalated: first !== null,
      });
      if (verdict.outcome === 'refused') throw refusalException(verdict.reason);
      const view = (
        row: transport_incident_escalations,
        duplicate: boolean,
      ) => ({
        escalation: {
          id: row.id,
          incidentId: row.incident_id,
          authorityClass: row.authority_class,
          escalatedAt: row.escalated_at,
        },
        incident: { id: incident.id, escalationState: 'escalated' as const },
        outboundContact: verdict.outboundContact,
        duplicate,
      });
      if (verdict.outcome === 'duplicate')
        return view(first as transport_incident_escalations, true);
      try {
        const row = await prisma.$transaction(async (tx) => {
          const created = await tx.transport_incident_escalations.create({
            data: {
              ...scope,
              incident_id: incident.id,
              escalated_by: ctx.userId,
              authority_class: dto.authority_class,
              reason: dto.reason,
              intent_id: dto.intent_id,
            },
          });
          await tx.transport_incidents.updateMany({
            where: { id: incident.id, ...scope, escalation_state: 'none' },
            data: { escalation_state: 'escalated' },
          });
          await auditTransport(
            tx,
            ctx,
            'transport.incident.escalated',
            { type: 'transport_incident', id: incident.id },
            { authority_class: dto.authority_class },
          );
          return created;
        });
        return view(row, false);
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // Another act - by this intent id or for this incident - won the race.
        const winner = await findEscalation(
          prisma,
          ctx.tenantId,
          incident.id,
          dto.intent_id,
        );
        return view(orConflict(winner), true);
      }
    }),
  );
}
