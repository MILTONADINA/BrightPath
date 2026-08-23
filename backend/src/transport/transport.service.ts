import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TransportFleetService } from './transport-fleet.service';
import { TransportRoutesService } from './transport-routes.service';
import { TransportAssignmentsService } from './transport-assignments.service';
import { VehicleListFilters } from './vehicle-service-due.helper';

@Injectable()
export class TransportService {
  constructor(
    private fleet: TransportFleetService,
    private routes: TransportRoutesService,
    private assignments: TransportAssignmentsService,
  ) {}

  // ========== VEHICLES ==========
  createVehicle(
    data: Prisma.transport_vehiclesUncheckedCreateInput,
    actorUserId: string,
  ) {
    return this.fleet.createVehicle(data, actorUserId);
  }
  findAllVehicles(tenantId: string, filters?: VehicleListFilters) {
    return this.fleet.findAllVehicles(tenantId, filters);
  }
  findVehicleById(id: string, tenantId: string) {
    return this.fleet.findVehicleById(id, tenantId);
  }
  updateVehicle(
    id: string,
    tenantId: string,
    data: Prisma.transport_vehiclesUncheckedUpdateInput,
  ) {
    return this.fleet.updateVehicle(id, tenantId, data);
  }
  deleteVehicle(id: string, tenantId: string) {
    return this.fleet.deleteVehicle(id, tenantId);
  }

  // ========== DRIVERS ==========
  createDriver(
    data: Prisma.transport_driversUncheckedCreateInput,
    actorUserId: string,
  ) {
    return this.fleet.createDriver(data, actorUserId);
  }
  findAllDrivers(
    tenantId: string,
    filters?: { status?: string; search?: string },
  ) {
    return this.fleet.findAllDrivers(tenantId, filters);
  }
  findDriverById(id: string, tenantId: string) {
    return this.fleet.findDriverById(id, tenantId);
  }
  updateDriver(
    id: string,
    tenantId: string,
    data: Prisma.transport_driversUncheckedUpdateInput,
  ) {
    return this.fleet.updateDriver(id, tenantId, data);
  }
  deleteDriver(id: string, tenantId: string) {
    return this.fleet.deleteDriver(id, tenantId);
  }

  // ========== ROUTES ==========
  createRoute(
    data: Prisma.transport_routesUncheckedCreateInput,
    actorUserId: string,
  ) {
    return this.routes.createRoute(data, actorUserId);
  }
  findAllRoutes(
    tenantId: string,
    filters?: { vehicleRegistration?: string; active?: boolean },
  ) {
    return this.routes.findAllRoutes(tenantId, filters);
  }
  findRouteById(id: string, tenantId: string, includeRoster = true) {
    return this.routes.findRouteById(id, tenantId, includeRoster);
  }
  updateRoute(
    id: string,
    tenantId: string,
    data: Prisma.transport_routesUncheckedUpdateInput,
  ) {
    return this.routes.updateRoute(id, tenantId, data);
  }
  deleteRoute(id: string, tenantId: string) {
    return this.routes.deleteRoute(id, tenantId);
  }

  // ========== ROUTE STOPS ==========
  addRouteStop(
    routeId: string,
    tenantId: string,
    data: Omit<
      Prisma.route_stopsUncheckedCreateInput,
      'route_id' | 'tenant_id'
    >,
  ) {
    return this.routes.addRouteStop(routeId, tenantId, data);
  }
  updateRouteStop(
    id: string,
    tenantId: string,
    data: Prisma.route_stopsUncheckedUpdateInput,
  ) {
    return this.routes.updateRouteStop(id, tenantId, data);
  }
  deleteRouteStop(id: string, tenantId: string) {
    return this.routes.deleteRouteStop(id, tenantId);
  }
  reorderRouteStops(
    routeId: string,
    stopOrders: { stopId: string; order: number }[],
    tenantId: string,
  ) {
    return this.routes.reorderRouteStops(routeId, stopOrders, tenantId);
  }

  // ========== STUDENT ASSIGNMENTS ==========
  assignStudentToRoute(data: {
    studentId: string;
    routeId: string;
    stopId?: string;
    tenantId: string;
  }) {
    return this.assignments.assignStudentToRoute(data);
  }
  removeStudentFromRoute(assignmentId: string, tenantId: string) {
    return this.assignments.removeStudentFromRoute(assignmentId, tenantId);
  }
  findStudentAssignments(
    tenantId: string,
    filters?: { routeId?: string; studentId?: string; active?: boolean },
  ) {
    return this.assignments.findStudentAssignments(tenantId, filters);
  }

  // ========== DRIVER-VEHICLE ASSIGNMENTS ==========
  assignDriverToVehicle(data: {
    driverId: string;
    vehicleId: string;
    tenantId: string;
  }) {
    return this.assignments.assignDriverToVehicle(data);
  }
  endDriverAssignment(assignmentId: string, tenantId: string) {
    return this.assignments.endDriverAssignment(assignmentId, tenantId);
  }

  // ========== STATS ==========
  getTransportStats(tenantId: string) {
    return this.assignments.getTransportStats(tenantId);
  }
}
