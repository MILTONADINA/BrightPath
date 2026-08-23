import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { createRouteStopWithNextOrder } from './route-stop-order.helper';
import {
  deleteRouteLocked,
  deleteRouteStopLocked,
} from './transport-delete.helper';

@Injectable()
export class TransportRoutesService {
  constructor(private prisma: PrismaService) {}
  // pickup/dropoff are @db.Time(6): a bare "HH:mm" 500s — convert to a datetime.
  private static toTime(t?: string | null): Date | undefined {
    if (!t) return undefined;
    const full = /^\d{2}:\d{2}$/.test(t) ? `${t}:00` : t;
    return new Date(`1970-01-01T${full}Z`);
  }
  async createRoute(
    data: Prisma.transport_routesUncheckedCreateInput,
    actorUserId: string,
  ) {
    await assertOrganizationInTenant(
      this.prisma,
      data.tenant_id,
      data.organization_id,
      actorUserId,
    );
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
        // R67: exclude soft-deleted students from the passenger count (else a
        // withdrawn student keeps inflating the dashboard's rider total).
        _count: {
          select: {
            transport_assignments: {
              where: { is_active: true, students: { deleted_at: null } },
            },
          },
        },
      },
      orderBy: { route_name: 'asc' },
      take: 100,
    });
  }

  async findRouteById(id: string, tenantId: string, includeRoster = true) {
    // Roster (other families' children: names, admission numbers, boarding stops)
    // is STAFF-ONLY — parents get route + stops only (mirrors GET /assignments).
    const route = await this.prisma.transport_routes.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        route_stops: { orderBy: { stop_order: 'asc' } },
        ...(includeRoster && {
          transport_assignments: {
            // R67: drop soft-deleted students so the roster doesn't resurface a
            // withdrawn student's PII to staff. Ended rows must also stay out:
            // DELETE /assignments/:id deactivates rather than deleting them.
            where: { is_active: true, students: { deleted_at: null } },
            include: { students: { select: STUDENT_IDENTITY_SELECT } },
          },
        }),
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
    // R28-02: block deleting a route while assignments cascade-reference it —
    // counted and deleted under ONE FOR UPDATE lock on the route, so an
    // assignment committed mid-check can't be cascade-erased unseen.
    return deleteRouteLocked(this.prisma, id, tenantId);
  }

  // ========== ROUTE STOPS ==========
  async addRouteStop(
    routeId: string,
    tenantId: string,
    data: Omit<
      Prisma.route_stopsUncheckedCreateInput,
      'route_id' | 'tenant_id'
    >,
  ) {
    // Ownership: route must be in the caller's tenant before attaching a stop.
    const route = await this.prisma.transport_routes.findFirst({
      where: { id: routeId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!route) throw new NotFoundException('Route not found');

    // Compute stop_order server-side (max+1) with a P2002 retry so concurrent
    // adds can't collide on @@unique([route_id, stop_order]); client value ignored.
    const { pickup_time, dropoff_time, stop_order: _ignored, ...rest } = data;
    return createRouteStopWithNextOrder(this.prisma.route_stops, routeId, {
      ...rest,
      route_id: routeId,
      tenant_id: tenantId,
      pickup_time: TransportRoutesService.toTime(pickup_time as string),
      dropoff_time: TransportRoutesService.toTime(dropoff_time as string),
    });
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
    const { pickup_time, dropoff_time, ...rest } = data;
    return this.prisma.route_stops.update({
      where: { id },
      data: {
        ...rest,
        ...(pickup_time !== undefined && {
          pickup_time: TransportRoutesService.toTime(pickup_time as string),
        }),
        ...(dropoff_time !== undefined && {
          dropoff_time: TransportRoutesService.toTime(dropoff_time as string),
        }),
      },
    });
  }

  async deleteRouteStop(id: string, tenantId: string) {
    const stop = await this.prisma.route_stops.findFirst({
      where: { id, transport_routes: { tenant_id: tenantId } },
    });
    if (!stop) throw new NotFoundException('Route stop not found');
    // transport_assignments.stop_id is ON DELETE SET NULL, so an unguarded
    // delete silently blanks the boarding point of every student on this stop
    // instead of failing — mirror the route guard above and refuse with counts.
    // Guard + delete hold the stop FOR UPDATE: a rider assigned between the two
    // would otherwise lose stop_id without ever being counted.
    return deleteRouteStopLocked(this.prisma, id, tenantId);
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

    // Two-pass to survive the non-deferrable @@unique([route_id, stop_order]):
    // pass 1 parks each stop in a disjoint temp range, pass 2 assigns finals —
    // a direct swap (A:1→2 while B holds 2) would violate it mid-statement.
    const OFFSET = 1_000_000;
    return this.prisma.$transaction(async (tx) => {
      for (const { stopId, order } of stopOrders) {
        await tx.route_stops.updateMany({
          where: { id: stopId, route_id: routeId },
          data: { stop_order: order + OFFSET },
        });
      }
      for (const { stopId, order } of stopOrders) {
        await tx.route_stops.updateMany({
          where: { id: stopId, route_id: routeId },
          data: { stop_order: order },
        });
      }
    });
  }
}
