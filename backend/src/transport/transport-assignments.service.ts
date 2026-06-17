import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  assertDriverInTenant,
  assertVehicleInTenant,
  assertStudentInTenant,
  assertRouteInTenant,
  assertStopInRouteTenant,
} from './transport-tenant-guards';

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
    academicYearId?: string;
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

    const existing = await this.prisma.transport_assignments.findFirst({
      where: {
        student_id: data.studentId,
        is_active: true,
        tenant_id: data.tenantId,
      },
    });

    if (existing) {
      throw new BadRequestException('Student is already assigned to a route');
    }

    // start_date is @db.Date — tenant-local date, not UTC-truncated new Date()
    // (off-by-one for an early-morning create in a UTC+ tenant).
    const startDate = await this.localDate(data.tenantId);

    return this.prisma.transport_assignments.create({
      data: {
        student_id: data.studentId,
        route_id: data.routeId,
        stop_id: data.stopId ?? (undefined as unknown as string),
        academic_year_id:
          data.academicYearId ?? (undefined as unknown as string),
        start_date: startDate,
        is_active: true,
        tenant_id: data.tenantId,
      },
    });
  }

  async removeStudentFromRoute(assignmentId: string, tenantId: string) {
    const assignment = await this.prisma.transport_assignments.findFirst({
      where: { id: assignmentId, tenant_id: tenantId },
    });

    if (!assignment) throw new NotFoundException('Assignment not found');

    return this.prisma.transport_assignments.update({
      where: { id: assignmentId },
      // end_date is @db.Date — tenant-local date, not UTC-truncated new Date().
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
        students: true,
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
    // Tenant-ownership (Prisma bypasses RLS): an ADMIN of tenant A must not be
    // able to supply tenant B's driverId/vehicleId.
    await assertDriverInTenant(this.prisma, data.driverId, data.tenantId);
    await assertVehicleInTenant(this.prisma, data.vehicleId, data.tenantId);

    // Close prior open assignments + create the new one atomically. The
    // updateMany MUST be tenant-scoped so it never touches another tenant's
    // assignment rows that happen to share the same driver_id.
    // end_date / assignment_date are @db.Date — tenant-local, not new Date().
    const today = await this.localDate(data.tenantId);
    return this.prisma.$transaction(async (tx) => {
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
    return this.prisma.driver_vehicle_assignments.update({
      where: { id: assignmentId },
      // end_date is @db.Date — tenant-local date, not UTC-truncated new Date().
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
