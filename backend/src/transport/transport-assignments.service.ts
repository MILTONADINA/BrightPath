import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  assignDriverVehicleGuarded,
  createStudentAssignmentGuarded,
  runSerializableTransportTransaction,
} from './transport-assignment-idempotency.helper';
import {
  assertDriverInTenant,
  assertVehicleInTenant,
  assertStudentInTenant,
  assertRouteInTenant,
  assertStopInRouteTenant,
} from './transport-tenant-guards';
import { computeTransportStats } from './transport-stats.helper';
import { MISSING_TRANSPORT_ACTOR } from './transport-read-organization-scope.helper';
import {
  assertDriverVehicleOrganization,
  assertStudentRouteOrganization,
} from './transport-operation-scope.helper';
import {
  findDriverAssignmentForWrite,
  findStudentAssignmentForWrite,
  findStudentAssignmentsForActor,
} from './transport-assignment-scope.helper';
import {
  assertRoutePublished,
  assignLearnerToTrip,
  endTripAssignment,
  type AssignLearnerInput,
} from './transport.helper';

@Injectable()
export class TransportAssignmentsService {
  constructor(private prisma: PrismaService) {}

  /** Tenant-local YYYY-MM-DD for @db.Date columns (avoids UTC truncation). */
  private localDate = (tenantId: string): Promise<string> =>
    resolveTenantLocalDate(this.prisma, tenantId);

  // ========== STUDENT ASSIGNMENTS ==========
  async assignStudentToRoute(
    data: {
      studentId: string;
      routeId: string;
      stopId?: string;
      tenantId: string;
    },
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    await assertStudentRouteOrganization(
      this.prisma,
      data.tenantId,
      actorUserId,
      data.studentId,
      data.routeId,
      data.stopId,
    );
    // Tenant-ownership (Prisma bypasses RLS, so these guards are the only layer).
    await assertStudentInTenant(this.prisma, data.studentId, data.tenantId);
    await assertRouteInTenant(this.prisma, data.routeId, data.tenantId);
    if (data.stopId) {
      await assertStopInRouteTenant(
        this.prisma,
        data.stopId,
        data.routeId,
        data.tenantId,
      );
    }
    // FR-011: a draft (never published) route enrolls no rider.
    await assertRoutePublished(this.prisma, data.tenantId, data.routeId);

    // start_date is @db.Date — tenant-local date, not UTC-truncated new Date().
    const startDate = await this.localDate(data.tenantId);

    // R81: Serializable tx serialises the active-assignment + route-capacity
    // checks with the create so concurrent submits can't double-book or over-fill
    // a route; a lost unique race (P2002) maps to the same 400 — see the helper.
    try {
      return await runSerializableTransportTransaction(this.prisma, (tx) =>
        createStudentAssignmentGuarded(tx, { ...data, startDate }),
      );
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new BadRequestException('Student is already assigned to a route');
      }
      throw err;
    }
  }

  /** FR-003/FR-004: capacity, consent and custody checked in one serializable transaction. */
  assignLearnerToTrip(
    data: AssignLearnerInput,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return assignLearnerToTrip(this.prisma, data, actorUserId);
  }

  /** Ends a learner's seat on a trip; refused while the learner is on board. */
  endTripAssignment(
    assignmentId: string,
    tenantId: string,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return endTripAssignment(this.prisma, tenantId, actorUserId, assignmentId);
  }

  async removeStudentFromRoute(
    assignmentId: string,
    tenantId: string,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    await findStudentAssignmentForWrite(
      this.prisma,
      assignmentId,
      tenantId,
      actorUserId,
    );
    // end_date is @db.Date — tenant-local date, not UTC-truncated new Date().
    return this.prisma.transport_assignments.update({
      where: { id: assignmentId },
      data: { is_active: false, end_date: await this.localDate(tenantId) },
    });
  }

  async findStudentAssignments(
    tenantId: string,
    filters?: { routeId?: string; studentId?: string; active?: boolean },
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return findStudentAssignmentsForActor(
      this.prisma,
      tenantId,
      actorUserId,
      filters,
    );
  }

  // ========== DRIVER-VEHICLE ASSIGNMENTS ==========
  async assignDriverToVehicle(
    data: {
      driverId: string;
      vehicleId: string;
      tenantId: string;
    },
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    await assertDriverVehicleOrganization(
      this.prisma,
      data.tenantId,
      actorUserId,
      data.driverId,
      data.vehicleId,
    );
    // Tenant-ownership (Prisma bypasses RLS): tenant A can't supply B's ids.
    await assertDriverInTenant(this.prisma, data.driverId, data.tenantId);
    await assertVehicleInTenant(this.prisma, data.vehicleId, data.tenantId);
    const today = await this.localDate(data.tenantId);
    // SERIALIZABLE + retry makes the read/close/create sequence concurrency
    // safe: two requests for one driver can no longer leave two open rows.
    return runSerializableTransportTransaction(this.prisma, (tx) =>
      assignDriverVehicleGuarded(tx, data, today),
    );
  }

  async endDriverAssignment(
    assignmentId: string,
    tenantId: string,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    await findDriverAssignmentForWrite(
      this.prisma,
      assignmentId,
      tenantId,
      actorUserId,
    );
    // end_date is @db.Date — tenant-local date, not UTC-truncated new Date().
    return this.prisma.driver_vehicle_assignments.update({
      where: { id: assignmentId },
      data: { end_date: await this.localDate(tenantId) },
    });
  }

  // ========== STATS ==========
  // Delegated to transport-stats.helper: this used to be seven bare .count()
  // calls returning no `monthlyRevenue`/`totalStops`/`totalStudents`, so three of
  // the portal's four transport tiles rendered `undefined || 0` — a constant
  // "KES 0K" next to a populated routes table. The helper measures all of them
  // (and the tenant's currency); the maths does not fit under the service cap.
  getTransportStats(tenantId: string, actorUserId: string) {
    return computeTransportStats(this.prisma, tenantId, actorUserId);
  }
}
