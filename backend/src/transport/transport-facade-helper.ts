import { Prisma } from '@prisma/client';
import { TransportCursorQueryDto } from './dto/transport-cursor-query.dto';
import type { AssignmentFilters } from './transport-assignment-scope.helper';
import { TransportAssignmentsService } from './transport-assignments.service';
import { TransportFleetService } from './transport-fleet.service';
import type { RouteListQuery } from './transport-routes-read.helper';
import { TransportRoutesService } from './transport-routes.service';
import { VehicleListFilters } from './vehicle-service-due.helper';
import type {
  AssignLearnerInput,
  RouteVersionQuery,
  VehicleEvidenceInput,
} from './transport.helper';

export class TransportFacadeHelper {
  constructor(
    protected fleet: TransportFleetService,
    protected routes: TransportRoutesService,
    protected assignments: TransportAssignmentsService,
  ) {}

  createVehicle(data: Prisma.transport_vehiclesUncheckedCreateInput & { evidence?: VehicleEvidenceInput[] }, actor: string) { return this.fleet.createVehicle(data, actor); } // prettier-ignore
  findAllVehicles(tenant: string, actor: string, filters?: VehicleListFilters, roles?: readonly string[]) { return this.fleet.findAllVehicles(tenant, actor, filters, roles); } // prettier-ignore
  findVehicleById(id: string, tenant: string, actor: string) { return this.fleet.findVehicleById(id, tenant, actor); } // prettier-ignore
  updateVehicle(id: string, tenant: string, data: Prisma.transport_vehiclesUncheckedUpdateInput & { evidence?: VehicleEvidenceInput[] }, actor: string) { return this.fleet.updateVehicle(id, tenant, data, actor); } // prettier-ignore
  getVehicleRecords(id: string, tenant: string, actor: string) { return this.fleet.getVehicleRecords(id, tenant, actor); } // prettier-ignore
  deleteVehicle(id: string, tenant: string, actor: string) { return this.fleet.deleteVehicle(id, tenant, actor); } // prettier-ignore

  createDriver(data: Prisma.transport_driversUncheckedCreateInput, actor: string) { return this.fleet.createDriver(data, actor); } // prettier-ignore
  findAllDrivers(tenant: string, actor: string, filters?: { status?: string; search?: string; page?: number; limit?: number }) { return this.fleet.findAllDrivers(tenant, actor, filters); } // prettier-ignore
  findDriverById(id: string, tenant: string, actor: string) { return this.fleet.findDriverById(id, tenant, actor); } // prettier-ignore
  updateDriver(id: string, tenant: string, data: Prisma.transport_driversUncheckedUpdateInput, actor: string) { return this.fleet.updateDriver(id, tenant, data, actor); } // prettier-ignore
  deleteDriver(id: string, tenant: string, actor: string) { return this.fleet.deleteDriver(id, tenant, actor); } // prettier-ignore

  createRoute(data: Prisma.transport_routesUncheckedCreateInput, actor: string) { return this.routes.createRoute(data, actor); } // prettier-ignore
  findAllRoutes(tenant: string, actor: string, query: RouteListQuery = {}) { return this.routes.findAllRoutes(tenant, actor, query); } // prettier-ignore
  findAssignedRoutePage(tenant: string, ids: string[], query: TransportCursorQueryDto = {}) { return this.routes.findAssignedRoutePage(tenant, ids, query); } // prettier-ignore
  findRouteById(id: string, tenant: string, roster: boolean, actor: string) { return this.routes.findRouteById(id, tenant, roster, actor); } // prettier-ignore
  updateRoute(id: string, tenant: string, data: Prisma.transport_routesUncheckedUpdateInput, actor: string) { return this.routes.updateRoute(id, tenant, data, actor); } // prettier-ignore
  deleteRoute(id: string, tenant: string, actor: string) { return this.routes.deleteRoute(id, tenant, actor); } // prettier-ignore
  publishRoute(id: string, tenant: string, intentId: string, actor: string) { return this.routes.publishRoute(id, tenant, intentId, actor); } // prettier-ignore
  listRouteVersions(id: string, tenant: string, query: RouteVersionQuery, actor: string) { return this.routes.listRouteVersions(id, tenant, query, actor); } // prettier-ignore

  addRouteStop(id: string, tenant: string, data: Omit<Prisma.route_stopsUncheckedCreateInput, 'route_id' | 'tenant_id'>, actor: string) { return this.routes.addRouteStop(id, tenant, data, actor); } // prettier-ignore
  updateRouteStop(id: string, tenant: string, data: Prisma.route_stopsUncheckedUpdateInput, actor: string) { return this.routes.updateRouteStop(id, tenant, data, actor); } // prettier-ignore
  deleteRouteStop(id: string, tenant: string, actor: string) { return this.routes.deleteRouteStop(id, tenant, actor); } // prettier-ignore
  reorderRouteStops(id: string, orders: { stopId: string; order: number }[], tenant: string, actor: string) { return this.routes.reorderRouteStops(id, orders, tenant, actor); } // prettier-ignore

  assignStudentToRoute(data: { studentId: string; routeId: string; stopId?: string; tenantId: string }, actor: string) { return this.assignments.assignStudentToRoute(data, actor); } // prettier-ignore
  assignLearnerToTrip(data: AssignLearnerInput, actor: string) { return this.assignments.assignLearnerToTrip(data, actor); } // prettier-ignore
  endTripAssignment(id: string, tenant: string, actor: string) { return this.assignments.endTripAssignment(id, tenant, actor); } // prettier-ignore
  removeStudentFromRoute(id: string, tenant: string, actor: string) { return this.assignments.removeStudentFromRoute(id, tenant, actor); } // prettier-ignore
  findStudentAssignments(tenant: string, filters?: AssignmentFilters, actor?: string) { return this.assignments.findStudentAssignments(tenant, filters, actor); } // prettier-ignore
  assignDriverToVehicle(data: { driverId: string; vehicleId: string; tenantId: string }, actor: string) { return this.assignments.assignDriverToVehicle(data, actor); } // prettier-ignore
  endDriverAssignment(id: string, tenant: string, actor: string) { return this.assignments.endDriverAssignment(id, tenant, actor); } // prettier-ignore
  getTransportStats(tenant: string, actor: string) { return this.assignments.getTransportStats(tenant, actor); } // prettier-ignore
}
