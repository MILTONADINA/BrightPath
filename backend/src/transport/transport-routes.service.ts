import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';

@Injectable()
export class TransportRoutesService {
  constructor(private prisma: PrismaService) {}

  // pickup_time/dropoff_time are @db.Time(6); a bare "HH:mm" 500s at runtime.
  // Convert to a full datetime first, mirroring ClinicVisitsService.
  private static toTime(t?: string | null): Date | undefined {
    if (!t) return undefined;
    const full = /^\d{2}:\d{2}$/.test(t) ? `${t}:00` : t;
    return new Date(`1970-01-01T${full}Z`);
  }

  // ========== ROUTES ==========
  async createRoute(data: Prisma.transport_routesUncheckedCreateInput) {
    await assertOrganizationInTenant(
      this.prisma,
      data.tenant_id,
      data.organization_id,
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
          include: { students: { select: STUDENT_IDENTITY_SELECT } },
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
    // R28-02: transport_assignments.route_id is onDelete: Cascade with no
    // deleted_at — deleting a route would hard-wipe every student's transport
    // assignment. Block the delete when active assignments exist. (route_stops
    // are pure children of the route, so they are NOT a blocker.)
    const assignments = await this.prisma.transport_assignments.count({
      where: { route_id: id, tenant_id: tenantId },
    });
    if (assignments > 0) {
      throw new ConflictException(
        `Cannot delete route: ${assignments} student transport assignment(s) reference it. Reassign or remove those first.`,
      );
    }
    return this.prisma.transport_routes.deleteMany({
      where: { id, tenant_id: tenantId },
    });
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
    // Ownership: the route must belong to the caller's tenant before we attach
    // a stop (Prisma bypasses RLS). Mirror updateRouteStop.
    const route = await this.prisma.transport_routes.findFirst({
      where: { id: routeId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!route) throw new NotFoundException('Route not found');

    // Compute stop_order server-side (max+1); a client-sent value collided on
    // @@unique([route_id, stop_order]) so the 2nd stop on a route always failed.
    const agg = await this.prisma.route_stops.aggregate({
      where: { route_id: routeId },
      _max: { stop_order: true },
    });
    const nextOrder = (agg._max.stop_order ?? 0) + 1;

    const { pickup_time, dropoff_time, stop_order: _ignored, ...rest } = data;
    return this.prisma.route_stops.create({
      data: {
        ...rest,
        route_id: routeId,
        tenant_id: tenantId,
        stop_order: nextOrder,
        pickup_time: TransportRoutesService.toTime(pickup_time as string),
        dropoff_time: TransportRoutesService.toTime(dropoff_time as string),
      },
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
