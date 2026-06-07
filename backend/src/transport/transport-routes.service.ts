import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TransportRoutesService {
  constructor(private prisma: PrismaService) {}

  // ========== ROUTES ==========
  async createRoute(data: Prisma.transport_routesUncheckedCreateInput) {
    return this.prisma.transport_routes.create({ data });
  }

  async findAllRoutes(
    tenantId: string,
    filters?: { vehicleRegistration?: string; active?: boolean },
  ) {
    const where: Prisma.transport_routesWhereInput = { tenant_id: tenantId };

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
        transport_assignments: { include: { students: true } },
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
    return this.prisma.transport_routes.deleteMany({
      where: { id, tenant_id: tenantId },
    });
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
    const stop = await this.prisma.route_stops.findFirst({
      where: { id, transport_routes: { tenant_id: tenantId } },
    });
    if (!stop) throw new NotFoundException('Route stop not found');
    return this.prisma.route_stops.update({ where: { id }, data });
  }

  async deleteRouteStop(id: string, tenantId: string) {
    const stop = await this.prisma.route_stops.findFirst({
      where: { id, transport_routes: { tenant_id: tenantId } },
    });
    if (!stop) throw new NotFoundException('Route stop not found');
    return this.prisma.route_stops.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async reorderRouteStops(
    routeId: string,
    stopOrders: { stopId: string; order: number }[],
    tenantId: string,
  ) {
    const route = await this.prisma.transport_routes.findFirst({
      where: { id: routeId, tenant_id: tenantId },
    });
    if (!route) throw new NotFoundException('Route not found');

    // Scope each stop update to the (validated) route — updateMany accepts a
    // non-unique filter, so a stopId from another route/tenant won't be touched.
    const updates = stopOrders.map(({ stopId, order }) =>
      this.prisma.route_stops.updateMany({
        where: { id: stopId, route_id: routeId },
        data: { stop_order: order },
      }),
    );
    return this.prisma.$transaction(updates);
  }
}
