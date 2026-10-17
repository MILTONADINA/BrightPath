import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateFuelLogDto,
  TRANSPORT_LIST_MAX_LIMIT,
} from './dto/transport-trips.dto';
import { fuel_logs } from '@prisma/client';
import {
  TRANSPORT_OPERATION_ROLES,
  authorizedTransportVehicleIds,
} from './transport-read-organization-scope.helper';
import { assertTransportTripOrganizations } from './transport-operation-scope.helper';

export interface FuelLogView {
  id: string;
  tenant_id: string;
  vehicle_id: string;
  date: Date;
  liters: number;
  cost: string;
  odometer_reading: number | null;
  fuel_type: string | null;
  station: string | null;
  receipt_number: string | null;
  recorded_by: string | null;
  notes: string | null;
  created_at: Date;
}

/**
 * Fuel logs (portal FuelLog). Tenant is resolved from the caller's profile —
 * never trusted from the client — and every query is tenant-scoped. liters/cost
 * are Prisma Decimals. Volume is dimensionless and may cross as a number;
 * money remains a fixed-scale string on the wire.
 */
@Injectable()
export class TransportFuelService {
  private static readonly MAX_TAKE = TRANSPORT_LIST_MAX_LIMIT;

  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private view(row: fuel_logs): FuelLogView {
    return {
      ...row,
      liters: Number(row.liters),
      cost: row.cost.toFixed(2),
    };
  }

  async list(userId: string, limit = 15): Promise<FuelLogView[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('No tenant for user');
    const vehicleIds = await authorizedTransportVehicleIds(
      this.prisma,
      tenantId,
      userId,
      TRANSPORT_OPERATION_ROLES,
    );
    const rows = await this.prisma.fuel_logs.findMany({
      where: { tenant_id: tenantId, vehicle_id: { in: vehicleIds } },
      orderBy: { date: 'desc' },
      take: Math.min(limit, TransportFuelService.MAX_TAKE),
    });
    return rows.map((r) => this.view(r));
  }

  async create(userId: string, dto: CreateFuelLogDto): Promise<FuelLogView> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('No tenant for user');
    await assertTransportTripOrganizations(
      this.prisma,
      tenantId,
      userId,
      dto.vehicle_id,
    );
    const vehicle = await this.prisma.transport_vehicles.findFirst({
      where: { id: dto.vehicle_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!vehicle) throw new BadRequestException('Vehicle not found in tenant');
    const row = await this.prisma.fuel_logs.create({
      data: {
        tenant_id: tenantId,
        vehicle_id: dto.vehicle_id,
        date: new Date(dto.date),
        liters: dto.liters,
        cost: dto.cost,
        odometer_reading: dto.odometer_reading ?? null,
        fuel_type: dto.fuel_type ?? null,
        station: dto.station ?? null,
        receipt_number: dto.receipt_number ?? null,
        recorded_by: userId,
        notes: dto.notes ?? null,
      },
    });
    return this.view(row);
  }
}
