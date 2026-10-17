import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateTripDto,
  TRANSPORT_LIST_MAX_LIMIT,
  UpdateTripDto,
} from './dto/transport-trips.dto';
import {
  assertRouteInTenant,
  assertDriverInTenant,
} from './transport-tenant-guards';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  assertTripStatusChangeAllowed,
  createTripWithLockedVehicle,
} from './transport-trip-create-helper';
import {
  TRANSPORT_OPERATION_ROLES,
  authorizedTransportVehicleIds,
} from './transport-read-organization-scope.helper';
import { assertTransportTripOrganizations } from './transport-operation-scope.helper';
import {
  TRANSPORT_TRIPS_UNAPPLIED_OMIT,
  TransportCustodyOperations,
  assertTripRouteUnpinned,
} from './transport.helper';

/**
 * Transport trips (portal TransportTrip). Tenant is resolved from the caller's
 * profile — never trusted from the client — and every query is tenant-scoped.
 * A referenced vehicle must belong to the caller's tenant, blocking a client
 * from attaching a trip to another tenant's vehicle.
 */
@Injectable()
export class TransportTripsService extends TransportCustodyOperations {
  private static readonly MAX_TAKE = TRANSPORT_LIST_MAX_LIMIT;

  constructor(prisma: PrismaService) {
    super(prisma);
  }

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async list(userId: string, limit = 20) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('No tenant for user');
    const vehicleIds = await authorizedTransportVehicleIds(
      this.prisma,
      tenantId,
      userId,
      TRANSPORT_OPERATION_ROLES,
    );
    return this.prisma.transport_trips.findMany({
      where: { tenant_id: tenantId, vehicle_id: { in: vehicleIds } },
      omit: TRANSPORT_TRIPS_UNAPPLIED_OMIT,
      orderBy: { trip_date: 'desc' },
      take: Math.min(limit, TransportTripsService.MAX_TAKE),
    });
  }

  async today(userId: string) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('No tenant for user');
    const vehicleIds = await authorizedTransportVehicleIds(
      this.prisma,
      tenantId,
      userId,
      TRANSPORT_OPERATION_ROLES,
    );
    // "Today" is the TENANT-LOCAL day, not server-UTC (Vercel runs UTC).
    // trip_date is @db.Date (midnight-UTC of the date): match [day, day+1).
    const localDate = await resolveTenantLocalDate(this.prisma, tenantId); // YYYY-MM-DD
    const start = new Date(localDate);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    return this.prisma.transport_trips.findMany({
      where: {
        tenant_id: tenantId,
        vehicle_id: { in: vehicleIds },
        trip_date: { gte: start, lt: end },
      },
      omit: TRANSPORT_TRIPS_UNAPPLIED_OMIT,
      orderBy: { departure_time: 'asc' },
      take: TransportTripsService.MAX_TAKE,
    });
  }

  async findOne(userId: string, id: string) {
    const tenantId = await this.tenant(userId);
    const vehicleIds = tenantId
      ? await authorizedTransportVehicleIds(
          this.prisma,
          tenantId,
          userId,
          TRANSPORT_OPERATION_ROLES,
        )
      : [];
    const row = tenantId
      ? await this.prisma.transport_trips.findFirst({
          where: { id, tenant_id: tenantId, vehicle_id: { in: vehicleIds } },
          omit: TRANSPORT_TRIPS_UNAPPLIED_OMIT,
        })
      : null;
    if (!row) throw new NotFoundException('Trip not found');
    return row;
  }

  async create(userId: string, dto: CreateTripDto) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('No tenant for user');
    await assertTransportTripOrganizations(
      this.prisma,
      tenantId,
      userId,
      dto.vehicle_id,
      dto.route_id,
      dto.driver_id,
    );
    // The FK alone is satisfied by any real UUID: a route/driver must ALSO
    // belong to the caller's tenant or a trip could cross tenants.
    if (dto.route_id)
      await assertRouteInTenant(this.prisma, dto.route_id, tenantId);
    if (dto.driver_id)
      await assertDriverInTenant(this.prisma, dto.driver_id, tenantId);
    return createTripWithLockedVehicle(this.prisma, tenantId, dto.vehicle_id, {
      tenant_id: tenantId,
      vehicle_id: dto.vehicle_id,
      route_id: dto.route_id ?? null,
      driver_id: dto.driver_id ?? null,
      trip_date: new Date(dto.trip_date),
      departure_time: dto.departure_time ?? null,
      arrival_time: dto.arrival_time ?? null,
      purpose: dto.purpose ?? null,
      status: dto.status ?? 'scheduled',
      passengers: dto.passengers ?? null,
      notes: dto.notes ?? null,
    });
  }

  async update(userId: string, id: string, dto: UpdateTripDto) {
    // Re-assert tenant ownership of the trip before mutating.
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Trip not found');
    const existing = await this.findOne(userId, id);
    await assertTransportTripOrganizations(
      this.prisma,
      tenantId,
      userId,
      existing.vehicle_id,
      dto.route_id ?? existing.route_id,
      dto.driver_id ?? existing.driver_id,
    );
    assertTripStatusChangeAllowed(existing.status, dto.status);
    // A repointed route/driver must belong to the caller's tenant too, and a
    // trip scheduled on a route version keeps its route (FR-012).
    if (dto.route_id) {
      await assertRouteInTenant(this.prisma, dto.route_id, tenantId);
      if (dto.route_id !== existing.route_id) {
        await assertTripRouteUnpinned(this.prisma, tenantId, id);
      }
    }
    if (dto.driver_id)
      await assertDriverInTenant(this.prisma, dto.driver_id, tenantId);
    const changed = await this.prisma.transport_trips.updateMany({
      where: { id, tenant_id: tenantId, status: existing.status },
      data: {
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.route_id !== undefined && { route_id: dto.route_id }),
        ...(dto.driver_id !== undefined && { driver_id: dto.driver_id }),
        ...(dto.trip_date !== undefined && {
          trip_date: new Date(dto.trip_date),
        }),
        ...(dto.departure_time !== undefined && {
          departure_time: dto.departure_time,
        }),
        ...(dto.arrival_time !== undefined && {
          arrival_time: dto.arrival_time,
        }),
        ...(dto.purpose !== undefined && { purpose: dto.purpose }),
        ...(dto.passengers !== undefined && { passengers: dto.passengers }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
        updated_at: new Date(),
      },
    });
    if (changed.count !== 1) {
      throw new ConflictException('Trip changed during this update');
    }
    return this.prisma.transport_trips.findFirst({
      where: { id, tenant_id: tenantId, vehicle_id: existing.vehicle_id },
      omit: TRANSPORT_TRIPS_UNAPPLIED_OMIT,
    });
  }
}
