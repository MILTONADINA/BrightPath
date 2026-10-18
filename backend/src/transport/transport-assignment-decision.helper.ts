import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { readAssignmentIntent } from './transport-assignment-receipt.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { UserRole } from '../auth/roles.decorator';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRowsForCapabilities,
} from '../common/organization-scope.helper';
import {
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

export interface AssignLearnerInput {
  tenantId: string;
  tripId: string;
  studentId: string;
  consentRef: string;
  intentId: string;
}

/** Custody of the learner by THIS guardian: a link plus a CURRENT authority. */
export async function guardianCustodyVerified(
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
      input.intentId,
    );
    const seatsInUse = await tx.transport_trip_assignments.count({
      where: { ...scope, status: 'assigned' },
    });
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
