import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TransportService {
  constructor(private prisma: PrismaService) {}

  // ========== VEHICLES ==========
  async createVehicle(data: Prisma.transport_vehiclesUncheckedCreateInput) {
    return this.prisma.transport_vehicles.create({ data });
  }

  async findAllVehicles(
    tenantId: string,
    filters?: {
      status?: string;
      search?: string;
    },
  ) {
    const where: Prisma.transport_vehiclesWhereInput = { tenant_id: tenantId };

    if (filters?.status) where.status = filters.status;
    if (filters?.search) {
      where.OR = [
        {
          vehicle_registration: {
            contains: filters.search,
            mode: 'insensitive',
          },
        },
        { make: { contains: filters.search, mode: 'insensitive' } },
        { model: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.transport_vehicles.findMany({
      where,
      include: {
        driver_vehicle_assignments: {
          where: { end_date: null },
          include: { transport_drivers: true },
        },
      },
      orderBy: { vehicle_registration: 'asc' },
      take: 100,
    });
  }

  async findVehicleById(id: string, tenantId: string) {
    const vehicle = await this.prisma.transport_vehicles.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        driver_vehicle_assignments: {
          include: { transport_drivers: true },
        },
      },
    });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    return vehicle;
  }

  async updateVehicle(
    id: string,
    tenantId: string,
    data: Prisma.transport_vehiclesUncheckedUpdateInput,
  ) {
    await this.findVehicleById(id, tenantId);
    return this.prisma.transport_vehicles.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteVehicle(id: string, tenantId: string) {
    await this.findVehicleById(id, tenantId);
    return this.prisma.transport_vehicles.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ========== DRIVERS ==========
  async createDriver(data: Prisma.transport_driversUncheckedCreateInput) {
    return this.prisma.transport_drivers.create({ data });
  }

  async findAllDrivers(
    tenantId: string,
    filters?: {
      status?: string;
      search?: string;
    },
  ) {
    const where: Prisma.transport_driversWhereInput = { tenant_id: tenantId };

    if (filters?.status) where.status = filters.status;
    if (filters?.search) {
      where.OR = [
        { first_name: { contains: filters.search, mode: 'insensitive' } },
        { last_name: { contains: filters.search, mode: 'insensitive' } },
        { phone: { contains: filters.search, mode: 'insensitive' } },
        { license_number: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.transport_drivers.findMany({
      where,
      include: {
        driver_vehicle_assignments: {
          where: { end_date: null },
          include: { transport_vehicles: true },
        },
      },
      orderBy: { first_name: 'asc' },
      take: 100,
    });
  }

  async findDriverById(id: string, tenantId: string) {
    const driver = await this.prisma.transport_drivers.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        driver_vehicle_assignments: {
          include: { transport_vehicles: true },
        },
      },
    });
    if (!driver) throw new NotFoundException('Driver not found');
    return driver;
  }

  async updateDriver(
    id: string,
    tenantId: string,
    data: Prisma.transport_driversUncheckedUpdateInput,
  ) {
    await this.findDriverById(id, tenantId);
    return this.prisma.transport_drivers.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteDriver(id: string, tenantId: string) {
    await this.findDriverById(id, tenantId);
    return this.prisma.transport_drivers.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ========== ROUTES ==========
  async createRoute(data: Prisma.transport_routesUncheckedCreateInput) {
    return this.prisma.transport_routes.create({ data });
  }

  async findAllRoutes(
    tenantId: string,
    filters?: {
      vehicleRegistration?: string;
      active?: boolean;
    },
  ) {
    const where: Prisma.transport_routesWhereInput = { tenant_id: tenantId };

    // transport_routes doesn't have vehicle_id, use vehicle_registration string field
    if (filters?.vehicleRegistration)
      where.vehicle_registration = filters.vehicleRegistration;
    if (filters?.active !== undefined) where.is_active = filters.active;

    return this.prisma.transport_routes.findMany({
      where,
      include: {
        route_stops: { orderBy: { stop_order: 'asc' } },
        _count: { select: { transport_assignments: true } },
      },
      orderBy: { route_name: 'asc' },
      take: 100,
    });
  }

  async findRouteById(id: string, tenantId: string) {
    const route = await this.prisma.transport_routes.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        route_stops: { orderBy: { stop_order: 'asc' } },
        transport_assignments: {
          include: { students: true },
        },
      },
    });
    if (!route) throw new NotFoundException('Route not found');
    return route;
  }

  async updateRoute(
    id: string,
    tenantId: string,
    data: Prisma.transport_routesUncheckedUpdateInput,
  ) {
    await this.findRouteById(id, tenantId);
    return this.prisma.transport_routes.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteRoute(id: string, tenantId: string) {
    await this.findRouteById(id, tenantId);
    return this.prisma.transport_routes.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ========== ROUTE STOPS ==========
  async addRouteStop(data: Prisma.route_stopsUncheckedCreateInput) {
    return this.prisma.route_stops.create({ data });
  }

  async updateRouteStop(
    id: string,
    tenantId: string,
    data: Prisma.route_stopsUncheckedUpdateInput,
  ) {
    // Verify ownership via parent route's tenant_id
    const stop = await this.prisma.route_stops.findFirst({
      where: { id, transport_routes: { tenant_id: tenantId } },
    });
    if (!stop) throw new NotFoundException('Route stop not found');
    return this.prisma.route_stops.update({
      where: { id },
      data,
    });
  }

  async deleteRouteStop(id: string, tenantId: string) {
    // Verify ownership via parent route's tenant_id
    const stop = await this.prisma.route_stops.findFirst({
      where: { id, transport_routes: { tenant_id: tenantId } },
    });
    if (!stop) throw new NotFoundException('Route stop not found');
    return this.prisma.route_stops.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  async reorderRouteStops(
    routeId: string,
    stopOrders: { stopId: string; order: number }[],
    tenantId: string,
  ) {
    // Validate the route belongs to this tenant before updating stops
    const route = await this.prisma.transport_routes.findFirst({
      where: { id: routeId, tenant_id: tenantId },
    });
    if (!route) throw new NotFoundException('Route not found');

    const updates = stopOrders.map(({ stopId, order }) =>
      this.prisma.route_stops.update({
        where: { id: stopId },
        data: { stop_order: order },
      }),
    );
    return this.prisma.$transaction(updates);
  }

  // ========== STUDENT ASSIGNMENTS ==========
  async assignStudentToRoute(data: {
    studentId: string;
    routeId: string;
    stopId?: string;
    academicYearId?: string;
    tenantId: string;
  }) {
    // Check if student is already assigned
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

    // Note: transport_assignments requires academic_year_id and start_date
    // pickup_time and dropoff_time don't exist on transport_assignments
    return this.prisma.transport_assignments.create({
      data: {
        student_id: data.studentId,
        route_id: data.routeId,
        stop_id: data.stopId ?? undefined as unknown as string,
        academic_year_id: data.academicYearId ?? undefined as unknown as string,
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
    filters?: {
      routeId?: string;
      studentId?: string;
      active?: boolean;
    },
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
    // End any existing assignment for this driver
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
