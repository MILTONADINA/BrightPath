import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { readAssignmentIntent } from './transport-assignment-receipt.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { UserRole } from '../auth/roles.decorator';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRowsForCapabilities,
} from '../common/organization-scope.helper';
import { custodyEventKind } from './transport-custody-kind.helper';
import {
  learnerPathAllowed,
  PICKUP_PATH_PROJECTION,
} from '../identity/learner-relationship-path-narrowing.helper';
import {
  CustodyEventKind,
  deriveCustodyState,
  evaluateAssignment,
  evaluateVehicleRecords,
  isAuthorityCurrent,
} from '../common/graph-transport-policy-helper';
import {
  loadTripAndVehicle,
  schoolScope,
  scopeCovers,
} from './transport-access.helper';
import { loadAuthorities } from './transport-authorities.helper';
import {
  Db,
  TRANSPORT_OFFICER_ROLES,
  TRANSPORT_SCHEMA,
  TransportContext,
} from './transport-core.helper';
import {
  loadVehicleEvidence,
  readTransportPolicy,
} from './transport-vehicle-records.helper';

const OCCUPANCY_PAGE = 500;

export interface AssignLearnerInput {
  tenantId: string;
  tripId: string;
  studentId: string;
  consentRef: string;
  intentId: string;
}

const GUARDIAN_LINK_LIMIT = 20;

/**
 * Custody of the learner by THIS guardian: a link plus a CURRENT authority.
 * FR-022 (US-21.10): with identity.relationships ON it ALSO requires a live
 * pickup-purpose relationship for this learner in this school. A guardian or
 * payer relationship alone never projects pickup_release, and a disputed,
 * expired, revoked or wrong-learner pickup relationship denies. Flag OFF:
 * the effective-dated handover authority alone decides (unchanged).
 */
export async function guardianCustodyVerified(
  db: Db,
  ctx: TransportContext,
  organizationId: string,
  studentId: string,
  now: Date,
): Promise<boolean> {
  // guardians.user_id is not unique: one account can own several guardian
  // rows, so the learner is reached through the LINK, never through an
  // arbitrary first guardian row.
  const links = await db.student_guardians.findMany({
    where: {
      tenant_id: ctx.tenantId,
      student_id: studentId,
      guardians: { tenant_id: ctx.tenantId, user_id: ctx.userId },
    },
    select: { guardian_id: true },
    take: GUARDIAN_LINK_LIMIT,
  });
  for (const { guardian_id: guardianId } of links) {
    const authorities = await loadAuthorities(
      db,
      schoolScope(ctx.tenantId, organizationId),
      studentId,
      guardianId,
      now,
    );
    if (authorities.some((authority) => isAuthorityCurrent(authority, now))) {
      return livePickupRelationship(db, ctx, organizationId, studentId, now);
    }
  }
  return false;
}

/** FR-022: the pickup-purpose live check (true while the flag is OFF). */
export function livePickupRelationship(
  db: Db,
  ctx: TransportContext,
  organizationId: string,
  studentId: string,
  now: Date,
): Promise<boolean> {
  return learnerPathAllowed(
    db,
    ctx.tenantId,
    [organizationId],
    ctx.userId,
    studentId,
    PICKUP_PATH_PROJECTION,
    { at: now },
  );
}

/**
 * Seats physically occupied on a trip: every 'assigned' seat PLUS every ended
 * seat whose learner is still in custody (boarded or uncertain). A withdrawal
 * ends the seat while the learner may still be aboard, and that seat cannot be
 * given to another learner until custody resolves (the requester's own ended
 * seat is excluded: a re-seat reuses it). Read inside the serializable
 * allocation transaction, so a custody event committing concurrently conflicts
 * with this write and is retried rather than counted stale.
 */
export async function countOccupiedSeats(
  tx: Db,
  scope: { tenant_id: string; organization_id: string; trip_id: string },
  requesterId: string,
): Promise<number> {
  const assigned = await requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
    tx.transport_trip_assignments.count({
      where: { ...scope, status: 'assigned' },
    }),
  );
  // The requester's own ended seat is the one a re-seat reuses, not a second.
  // Both reads are keyset-paged (never a silent truncation of a capacity count).
  const ended: Array<{ id: string; student_id: string }> = [];
  for (let cursor: string | undefined; ;) {
    const page = await requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
      tx.transport_trip_assignments.findMany({
        where: {
          ...scope,
          status: { not: 'assigned' },
          student_id: { not: requesterId },
        },
        select: { id: true, student_id: true },
        orderBy: { id: 'asc' },
        take: OCCUPANCY_PAGE,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
    );
    assertMaterializationWithinLimit(
      ended.length,
      page.length,
      'transport occupancy',
    );
    ended.push(...page);
    if (page.length < OCCUPANCY_PAGE) break;
    cursor = page[page.length - 1].id;
  }
  if (ended.length === 0) return assigned;
  const kindsByStudent = new Map<string, Array<{ kind: CustodyEventKind }>>();
  let custodyRows = 0;
  for (let cursor: string | undefined; ;) {
    const page = await requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
      tx.transport_custody_events.findMany({
        where: {
          ...scope,
          student_id: { in: ended.map((seat) => seat.student_id) },
        },
        select: { id: true, student_id: true, kind: true },
        orderBy: { id: 'asc' },
        take: OCCUPANCY_PAGE,
        ...(cursor
          ? {
              cursor: {
                tenant_id_id: { tenant_id: scope.tenant_id, id: cursor },
              },
              skip: 1,
            }
          : {}),
      }),
    );
    assertMaterializationWithinLimit(
      custodyRows,
      page.length,
      'transport custody events',
    );
    custodyRows += page.length;
    for (const event of page) {
      const kinds = kindsByStudent.get(event.student_id) ?? [];
      kinds.push({ kind: custodyEventKind(event.kind) });
      kindsByStudent.set(event.student_id, kinds);
    }
    if (page.length < OCCUPANCY_PAGE) break;
    cursor = page[page.length - 1].id;
  }
  const holding = ended.filter((seat) => {
    const state = deriveCustodyState({
      assigned: false,
      events: kindsByStudent.get(seat.student_id) ?? [],
    });
    return state === 'boarded' || state === 'uncertain';
  });
  return assigned + holding.length;
}

export type ActorRoleRows = Awaited<ReturnType<typeof resolveActorRoleRows>>;

export const assignmentChanged = () =>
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
export function decideAssignment(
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
    // Lifecycle transitions update this row before releasing memberships. Hold
    // the same row until the seat commits: withdrawal then either precedes the
    // eligibility read or waits and releases the newly committed seat.
    const [locked] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM public.students WHERE id = ${input.studentId}::uuid
        AND tenant_id = ${ctx.tenantId}::uuid
        AND organization_id = ${organizationId}::uuid FOR UPDATE
    `);
    if (!locked) throw new NotFoundException('Student not found');
    const student = await tx.students.findFirst({
      where: {
        id: input.studentId,
        tenant_id: ctx.tenantId,
        organization_id: organizationId,
        deleted_at: null,
        current_status: { notIn: ['withdrawn', 'graduated', 'transferred'] },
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
    const priorIntent = await readAssignmentIntent(
      tx,
      ctx.tenantId,
      organizationId,
      input.intentId,
    );
    const seatsInUse = await countOccupiedSeats(tx, scope, student.id);
    const verdict = evaluateAssignment({
      actor,
      consentRef: input.consentRef,
      routePublished: trip.route_version_id !== null,
      // The seat THIS intent created or re-seated is a replay whatever has
      // become of it (a retried request never resurrects a seat an officer
      // ended, and a reassignment keeps every earlier intent recognisable);
      // any other row holds the seat only while it is 'assigned'.
      alreadyAssigned:
        existing !== null &&
        (existing.status === 'assigned' ||
          priorIntent?.assignment_id === existing.id),
      vehicleRecords,
      capacity: { capacity: vehicle.capacity, seatsInUse },
    });
    return { verdict, existing, scope, student, priorIntent };
  });
}
