import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFacilityDto, UpdateFacilityDto } from './dto/maintenance.dto';

/**
 * Facilities registry (portal Facility). Tenant is resolved from the caller's
 * profile — never trusted from the client — and every query is tenant-scoped.
 */
@Injectable()
export class MaintenanceFacilitiesService {
  private static readonly MAX_TAKE = 500;

  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async list(userId: string) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    return this.prisma.facilities.findMany({
      where: { tenant_id: tenantId },
      orderBy: { name: 'asc' },
      take: MaintenanceFacilitiesService.MAX_TAKE,
    });
  }

  async findOne(userId: string, id: string) {
    const tenantId = await this.tenant(userId);
    const row = tenantId
      ? await this.prisma.facilities.findFirst({
          where: { id, tenant_id: tenantId },
        })
      : null;
    if (!row) throw new NotFoundException('Facility not found');
    return row;
  }

  async create(userId: string, dto: CreateFacilityDto) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('No tenant for user');
    return this.prisma.facilities.create({
      data: {
        tenant_id: tenantId,
        name: dto.name,
        type: dto.type ?? null,
        building: dto.building ?? null,
        floor: dto.floor ?? null,
        capacity: dto.capacity ?? null,
        status: dto.status ?? 'active',
        description: dto.description ?? null,
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateFacilityDto) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Facility not found');
    // Re-assert tenant ownership before mutating.
    await this.findOne(userId, id);
    return this.prisma.facilities.update({
      where: { id, tenant_id: tenantId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.type !== undefined && { type: dto.type }),
        ...(dto.building !== undefined && { building: dto.building }),
        ...(dto.floor !== undefined && { floor: dto.floor }),
        ...(dto.capacity !== undefined && { capacity: dto.capacity }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.description !== undefined && { description: dto.description }),
        updated_at: new Date(),
      },
    });
  }
}
