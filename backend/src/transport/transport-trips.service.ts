import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTripDto, UpdateTripDto } from './dto/transport-trips.dto';

/**
 * Transport trips (portal TransportTrip). Tenant is resolved from the caller's
 * profile — never trusted from the client — and every query is tenant-scoped.
 * A referenced vehicle must belong to the caller's tenant, blocking a client
 * from attaching a trip to another tenant's vehicle.
 */
@Injectable()
export class TransportTripsService {
  private static readonly MAX_TAKE = 200;

  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private async assertVehicleInTenant(vehicleId: string, tenantId: string) {
    const v = await this.prisma.transport_vehicles.findFirst({
      where: { id: vehicleId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!v) throw new BadRequestException('Vehicle not found in tenant');
  }

  async list(userId: string, limit = 20) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    return this.prisma.transport_trips.findMany({
      where: { tenant_id: tenantId },
      orderBy: { trip_date: 'desc' },
      take: Math.min(limit, TransportTripsService.MAX_TAKE),
    });
  }

  async today(userId: string) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return this.prisma.transport_trips.findMany({
      where: { tenant_id: tenantId, trip_date: { gte: start, lt: end } },
      orderBy: { departure_time: 'asc' },
      take: TransportTripsService.MAX_TAKE,
    });
  }

  async findOne(userId: string, id: string) {
    const tenantId = await this.tenant(userId);
    const row = tenantId
      ? await this.prisma.transport_trips.findFirst({
          where: { id, tenant_id: tenantId },
        })
      : null;
    if (!row) throw new NotFoundException('Trip not found');
    return row;
  }

  async create(userId: string, dto: CreateTripDto) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('No tenant for user');
    await this.assertVehicleInTenant(dto.vehicle_id, tenantId);
    return this.prisma.transport_trips.create({
      data: {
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
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateTripDto) {
    // Re-assert tenant ownership before mutating.
    await this.findOne(userId, id);
    return this.prisma.transport_trips.update({
      where: { id },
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
  }
}
