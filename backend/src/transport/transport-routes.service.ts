import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import {
  findAllTransportRoutes,
  findAssignedTransportRoutePage,
  type RouteListQuery,
} from './transport-routes-read.helper';
import { TransportCursorQueryDto } from './dto/transport-cursor-query.dto';
import { MISSING_TRANSPORT_ACTOR } from './transport-read-organization-scope.helper';
import {
  listRouteVersions,
  publishRouteVersion,
  type RouteVersionQuery,
} from './transport.helper';
import {
  addTransportRouteStopForActor,
  deleteTransportRouteForActor,
  deleteTransportRouteStopForActor,
  findTransportRouteForActor,
  reorderTransportRouteStopsForActor,
  updateTransportRouteForActor,
  updateTransportRouteStopForActor,
} from './transport-routes-scoped-write.helper';

@Injectable()
export class TransportRoutesService {
  constructor(private prisma: PrismaService) {}
  async createRoute(
    data: Prisma.transport_routesUncheckedCreateInput,
    actorUserId: string,
  ) {
    await assertOrganizationInTenant(
      this.prisma,
      data.tenant_id,
      data.organization_id,
      actorUserId,
      ['admin', 'principal'],
    );
    return this.prisma.transport_routes.create({ data });
  }

  async findAllRoutes(
    tenantId: string,
    actorUserId: string,
    query: RouteListQuery = {},
  ) {
    return findAllTransportRoutes(this.prisma, tenantId, actorUserId, query);
  }

  findAssignedRoutePage(
    tenantId: string,
    routeIds: string[],
    query: TransportCursorQueryDto = {},
  ) {
    return findAssignedTransportRoutePage(
      this.prisma,
      tenantId,
      routeIds,
      query,
    );
  }

  async findRouteById(
    id: string,
    tenantId: string,
    includeRoster = true,
    actorUserId = MISSING_TRANSPORT_ACTOR,
    capabilityRoles?: readonly string[],
  ) {
    return findTransportRouteForActor(
      this.prisma,
      id,
      tenantId,
      includeRoster,
      actorUserId,
      capabilityRoles,
    );
  }

  async updateRoute(
    id: string,
    tenantId: string,
    data: Prisma.transport_routesUncheckedUpdateInput,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return updateTransportRouteForActor(
      this.prisma,
      id,
      tenantId,
      data,
      actorUserId,
    );
  }

  async deleteRoute(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return deleteTransportRouteForActor(this.prisma, id, tenantId, actorUserId);
  }

  /** FR-011: publish the next immutable route version (stops and times only). */
  publishRoute(
    id: string,
    tenantId: string,
    intentId: string,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return publishRouteVersion(
      this.prisma,
      tenantId,
      actorUserId,
      id,
      intentId,
    );
  }

  /** Version history plus the minimum draft projection (no learner locations). */
  listRouteVersions(
    id: string,
    tenantId: string,
    query: RouteVersionQuery = {},
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return listRouteVersions(this.prisma, tenantId, actorUserId, id, query);
  }

  // ========== ROUTE STOPS ==========
  async addRouteStop(
    routeId: string,
    tenantId: string,
    data: Omit<
      Prisma.route_stopsUncheckedCreateInput,
      'route_id' | 'tenant_id'
    >,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return addTransportRouteStopForActor(
      this.prisma,
      routeId,
      tenantId,
      data,
      actorUserId,
    );
  }

  async updateRouteStop(
    id: string,
    tenantId: string,
    data: Prisma.route_stopsUncheckedUpdateInput,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return updateTransportRouteStopForActor(
      this.prisma,
      id,
      tenantId,
      data,
      actorUserId,
    );
  }

  async deleteRouteStop(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return deleteTransportRouteStopForActor(
      this.prisma,
      id,
      tenantId,
      actorUserId,
    );
  }

  async reorderRouteStops(
    routeId: string,
    stopOrders: { stopId: string; order: number }[],
    tenantId: string,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return reorderTransportRouteStopsForActor(
      this.prisma,
      routeId,
      stopOrders,
      tenantId,
      actorUserId,
    );
  }
}
