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

  // ========== STUDENT ASSIGNMENTS ==========
  async assignStudentToRoute(data: {
    studentId: string;
    routeId: string;
    stopId?: string;
    academicYearId?: string;
    tenantId: string;
  }) {
    // Tenant-ownership: every referenced entity (student, route, stop) must
    // belong to the caller's tenant before we FK-reference it. The Prisma DB
    // role bypasses RLS, so these guards are the only isolation layer.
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

    // start_date is @db.Date (date-only). Writing new Date() (a UTC timestamp)
    // truncates to the UTC calendar date, off-by-one for an early-morning
    // create in a UTC+ tenant. Store the tenant-LOCAL calendar date instead.
    const startDate = await resolveTenantLocalDate(this.prisma, data.tenantId);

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
      data: { is_active: false, end_date: new Date() },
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
    // Tenant-ownership: both driver and vehicle must belong to the caller's
    // tenant. Prisma bypasses RLS, so without these guards an ADMIN of tenant
    // A could supply tenant B's driverId/vehicleId.
    await assertDriverInTenant(this.prisma, data.driverId, data.tenantId);
    await assertVehicleInTenant(this.prisma, data.vehicleId, data.tenantId);

    // Close prior open assignments + create the new one atomically. The
    // updateMany MUST be tenant-scoped so it never touches another tenant's
    // assignment rows that happen to share the same driver_id.
    return this.prisma.$transaction(async (tx) => {
      await tx.driver_vehicle_assignments.updateMany({
        where: {
          driver_id: data.driverId,
          tenant_id: data.tenantId,
          end_date: null,
        },
        data: { end_date: new Date() },
      });

      return tx.driver_vehicle_assignments.create({
        data: {
          driver_id: data.driverId,
          vehicle_id: data.vehicleId,
          assignment_date: new Date(),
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
      data: { end_date: new Date() },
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
