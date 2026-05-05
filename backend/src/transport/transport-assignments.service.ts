import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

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

    return this.prisma.transport_assignments.create({
      data: {
        student_id: data.studentId,
        route_id: data.routeId,
        stop_id: data.stopId ?? (undefined as unknown as string),
        academic_year_id:
          data.academicYearId ?? (undefined as unknown as string),
        start_date: new Date(),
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
    await this.prisma.driver_vehicle_assignments.updateMany({
      where: { driver_id: data.driverId, end_date: null },
      data: { end_date: new Date() },
    });

    return this.prisma.driver_vehicle_assignments.create({
      data: {
        driver_id: data.driverId,
        vehicle_id: data.vehicleId,
        assignment_date: new Date(),
        tenant_id: data.tenantId,
      },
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
