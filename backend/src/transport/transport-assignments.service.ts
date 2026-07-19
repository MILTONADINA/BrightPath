import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  findOpenDriverVehicle,
  createStudentAssignmentGuarded,
} from './transport-assignment-idempotency.helper';
import {
  assertDriverInTenant,
  assertVehicleInTenant,
  assertStudentInTenant,
  assertRouteInTenant,
  assertStopInRouteTenant,
} from './transport-tenant-guards';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';

@Injectable()
export class TransportAssignmentsService {
  constructor(private prisma: PrismaService) {}

  /** Tenant-local YYYY-MM-DD for @db.Date columns (avoids UTC truncation). */
  private localDate = (tenantId: string): Promise<string> =>
    resolveTenantLocalDate(this.prisma, tenantId);

  // ========== STUDENT ASSIGNMENTS ==========
  async assignStudentToRoute(data: {
    studentId: string;
    routeId: string;
    stopId?: string;
    tenantId: string;
  }) {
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

    // start_date is @db.Date — tenant-local date, not UTC-truncated new Date().
    const startDate = await this.localDate(data.tenantId);

    // R81: Serializable tx serialises the active-assignment + route-capacity
    // checks with the create so concurrent submits can't double-book or over-fill
    // a route; a lost unique race (P2002) maps to the same 400 — see the helper.
    try {
      return await this.prisma.$transaction(
        (tx) => createStudentAssignmentGuarded(tx, { ...data, startDate }),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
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

  async removeStudentFromRoute(assignmentId: string, tenantId: string) {
    const assignment = await this.prisma.transport_assignments.findFirst({
      where: { id: assignmentId, tenant_id: tenantId },
    });

    if (!assignment) throw new NotFoundException('Assignment not found');
    // end_date is @db.Date — tenant-local date, not UTC-truncated new Date().
    return this.prisma.transport_assignments.update({
      where: { id: assignmentId },
      data: { is_active: false, end_date: await this.localDate(tenantId) },
    });
  }

  async findStudentAssignments(
    tenantId: string,
    filters?: { routeId?: string; studentId?: string; active?: boolean },
  ) {
    const where: Prisma.transport_assignmentsWhereInput = {
      tenant_id: tenantId,
    };

    if (filters?.routeId) where.route_id = filters.routeId;
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.active !== undefined) where.is_active = filters.active;

    return this.prisma.transport_assignments.findMany({
      where,
      include: {
        // PII clamp: TEACHER reaches GET /transport/assignments; the portal only
        // renders first/last name + admission_number. `students:true` would leak
        // national_id / date_of_birth / guardian_* — project identity fields only.
        students: { select: STUDENT_IDENTITY_SELECT },
        transport_routes: true,
        route_stops: true,
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  // ========== DRIVER-VEHICLE ASSIGNMENTS ==========
  async assignDriverToVehicle(data: {
    driverId: string;
    vehicleId: string;
    tenantId: string;
  }) {
    // Tenant-ownership (Prisma bypasses RLS): tenant A can't supply B's ids.
    await assertDriverInTenant(this.prisma, data.driverId, data.tenantId);
    await assertVehicleInTenant(this.prisma, data.vehicleId, data.tenantId);
    const today = await this.localDate(data.tenantId);
    return this.prisma.$transaction(async (tx) => {
      // R77-05 idempotency: skip if this driver+vehicle is already open.
      const open = await findOpenDriverVehicle(
        tx,
        data.driverId,
        data.vehicleId,
        data.tenantId,
      );
      if (open) return open;
      await tx.driver_vehicle_assignments.updateMany({
        where: {
          driver_id: data.driverId,
          tenant_id: data.tenantId,
          end_date: null,
        },
        data: { end_date: today },
      });

      return tx.driver_vehicle_assignments.create({
        data: {
          driver_id: data.driverId,
          vehicle_id: data.vehicleId,
          assignment_date: today,
          tenant_id: data.tenantId,
        },
      });
    });
  }

  async endDriverAssignment(assignmentId: string, tenantId: string) {
    const assignment = await this.prisma.driver_vehicle_assignments.findFirst({
      where: { id: assignmentId, tenant_id: tenantId },
    });
    if (!assignment) throw new NotFoundException('Driver assignment not found');
    // end_date is @db.Date — tenant-local date, not UTC-truncated new Date().
    return this.prisma.driver_vehicle_assignments.update({
      where: { id: assignmentId },
      data: { end_date: await this.localDate(tenantId) },
    });
  }

  // ========== STATS ==========
  async getTransportStats(tenantId: string) {
    const [
      totalVehicles,
      activeVehicles,
      totalDrivers,
      activeDrivers,
      totalRoutes,
      activeRoutes,
      totalAssignments,
    ] = await Promise.all([
      this.prisma.transport_vehicles.count({ where: { tenant_id: tenantId } }),
      this.prisma.transport_vehicles.count({
        where: { tenant_id: tenantId, status: 'active' },
      }),
      this.prisma.transport_drivers.count({ where: { tenant_id: tenantId } }),
      this.prisma.transport_drivers.count({
        where: { tenant_id: tenantId, status: 'active' },
      }),
      this.prisma.transport_routes.count({ where: { tenant_id: tenantId } }),
      this.prisma.transport_routes.count({
        where: { tenant_id: tenantId, is_active: true },
      }),
      this.prisma.transport_assignments.count({
        where: { tenant_id: tenantId, is_active: true },
      }),
    ]);

    return {
      totalVehicles,
      activeVehicles,
      totalDrivers,
      activeDrivers,
      totalRoutes,
      activeRoutes,
      studentsUsingTransport: totalAssignments,
    };
  }
}
