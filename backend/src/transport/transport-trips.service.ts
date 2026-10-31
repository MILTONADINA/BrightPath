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
import { assertTripRefsInSchool } from './transport-tenant-guards';
import { recentTripsPage, todayTripsPage } from './transport-trip-page.helper';
import {
  assertTripStatusChangeAllowed,
  createTripWithLockedVehicle,
} from './transport-trip-create-helper';
import { tripCreateDigest } from './transport-trip-intent.helper';
import {
  TRANSPORT_OPERATION_ROLES,
  authorizedTransportVehicleIds,
} from './transport-read-organization-scope.helper';
import { assertTransportTripOrganizations } from './transport-operation-scope.helper';
import {
  TRANSPORT_TRIPS_UNAPPLIED_OMIT,
  TransportCustodyOperations,
  type TransportContext,
  assertTripRouteUnpinned,
} from './transport.helper';

/**
 * Transport trips (portal TransportTrip). Tenant and actor come from the
 * request's required-actor API (never the client body) and every query is
 * tenant-scoped.
 * A referenced vehicle must belong to the caller's tenant, blocking a client
 * from attaching a trip to another tenant's vehicle.
 */
@Injectable()
export class TransportTripsService extends TransportCustodyOperations {
  private static readonly MAX_TAKE = TRANSPORT_LIST_MAX_LIMIT;

  constructor(prisma: PrismaService) {
    super(prisma);
  }

  async list(actor: TransportContext, limit = 20, page = 1) {
    const { tenantId, userId } = actor;
    const vehicleIds = await authorizedTransportVehicleIds(
      this.prisma,
      tenantId,
      userId,
      TRANSPORT_OPERATION_ROLES,
    );
    return recentTripsPage(this.prisma, tenantId, vehicleIds, limit, page);
  }

  async today(
    actor: TransportContext,
    limit = TransportTripsService.MAX_TAKE,
    page = 1,
  ) {
    const { tenantId, userId } = actor;
    const vehicleIds = await authorizedTransportVehicleIds(
      this.prisma,
      tenantId,
      userId,
      TRANSPORT_OPERATION_ROLES,
    );
    return todayTripsPage(this.prisma, tenantId, vehicleIds, limit, page);
  }

  async findOne(actor: TransportContext, id: string) {
    const { tenantId, userId } = actor;
    const vehicleIds = await authorizedTransportVehicleIds(
      this.prisma,
      tenantId,
      userId,
      TRANSPORT_OPERATION_ROLES,
    );
    const row = await this.prisma.transport_trips.findFirst({
      where: { id, tenant_id: tenantId, vehicle_id: { in: vehicleIds } },
      omit: TRANSPORT_TRIPS_UNAPPLIED_OMIT,
    });
    if (!row) throw new NotFoundException('Trip not found');
    return row;
  }

  async create(actor: TransportContext, dto: CreateTripDto) {
    const { tenantId, userId } = actor;
    const { organizationId } = await assertTransportTripOrganizations(
      this.prisma,
      tenantId,
      userId,
      dto.vehicle_id,
      dto.route_id,
      dto.driver_id,
    );
    // The FK alone accepts any real UUID: route/driver must be in the tenant.
    await assertTripRefsInSchool(this.prisma, { routeId: dto.route_id, driverId: dto.driver_id }, tenantId, organizationId); // prettier-ignore
    const payload = {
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
    };
    return createTripWithLockedVehicle(
      this.prisma,
      tenantId,
      organizationId,
      dto.vehicle_id,
      { tenant_id: tenantId, ...payload },
      { id: dto.intent_id, digest: tripCreateDigest(payload) },
    );
  }

  async update(actor: TransportContext, id: string, dto: UpdateTripDto) {
    // Re-assert tenant ownership of the trip before mutating.
    const { tenantId, userId } = actor;
    const existing = await this.findOne(actor, id);
    const { organizationId } = await assertTransportTripOrganizations(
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
    const org = organizationId;
    await assertTripRefsInSchool(this.prisma, { routeId: dto.route_id }, tenantId, org); // prettier-ignore
    // Presence, not truthiness: a null that slipped past validation must hit
    // this typed 409, never the database trigger's raw 23514.
    if (dto.route_id !== undefined && dto.route_id !== existing.route_id) {
      await assertTripRouteUnpinned(this.prisma, tenantId, id);
    }
    await assertTripRefsInSchool(this.prisma, { driverId: dto.driver_id }, tenantId, org); // prettier-ignore
    const changed = await this.prisma.transport_trips.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        vehicle_id: existing.vehicle_id,
        status: existing.status,
      },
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
