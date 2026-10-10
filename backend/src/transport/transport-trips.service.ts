import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTripDto, UpdateTripDto } from './dto/transport-trips.dto';
import {
  assertRouteInTenant,
  assertDriverInTenant,
} from './transport-tenant-guards';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { createTripWithLockedVehicle } from './transport-trip-create-helper';
import {
  TRANSPORT_OPERATION_ROLES,
  authorizedTransportVehicleIds,
} from './transport-read-organization-scope.helper';
import { assertTransportTripOrganizations } from './transport-operation-scope.helper';
import { TransportCustodyOperations } from './transport.helper';

/**
 * Transport trips (portal TransportTrip). Tenant is resolved from the caller's
 * profile — never trusted from the client — and every query is tenant-scoped.
 * A referenced vehicle must belong to the caller's tenant, blocking a client
 * from attaching a trip to another tenant's vehicle.
 */
@Injectable()
export class TransportTripsService extends TransportCustodyOperations {
  private static readonly MAX_TAKE = 200;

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
    // "Today" must be the TENANT-LOCAL calendar day, not server-UTC — on Vercel
    // the backend runs UTC, so getDate() would return yesterday's/tomorrow's
    // trips for a non-UTC tenant near midnight. trip_date is @db.Date (stored as
    // midnight-UTC of the date), so match [localDate, localDate+1) in UTC.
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
    // A caller-supplied route/driver must ALSO belong to the caller's tenant —
    // the FK alone is satisfied by any real UUID, so without this a trip could
    // be attached to another tenant's route/driver (cross-tenant integrity).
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
    // R77: terminal state-machine guard (mirrors maintenance-requests). A bare
    // `status: dto.status` write would let a completed/cancelled trip be flipped
    // back to scheduled/in_progress, resurrecting a finished trip into live
    // rosters/dashboards. Refuse a STATUS change off a terminal row; benign
    // non-status field edits stay allowed.
    if (
      dto.status !== undefined &&
      dto.status !== existing.status &&
      (existing.status === 'completed' || existing.status === 'cancelled')
    ) {
      throw new BadRequestException(
        `Trip is ${existing.status} and its status cannot be changed`,
      );
    }
    // A repointed route/driver must belong to the caller's tenant too.
    if (dto.route_id)
      await assertRouteInTenant(this.prisma, dto.route_id, tenantId);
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
    });
  }
}
