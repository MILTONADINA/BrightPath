import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateTvetEquipmentDto } from './dto/update-tvet-equipment.dto';

/**
 * Mutations for TVET workshop equipment (tvet_equipment). Reads and creation
 * live in MiscTvetEquipmentController (@Controller('tvet/equipment')); this
 * service owns the PATCH (status update) the portal calls via
 * updateEquipmentStatus. Tenant is resolved from the caller's profile and
 * ownership is re-asserted before any write.
 */
@Injectable()
export class TvetEquipmentService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Update a single equipment row's status, scoped to the caller's tenant. */
  async updateStatus(
    userId: string,
    equipmentId: string,
    dto: UpdateTvetEquipmentDto,
  ) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('TVET equipment not found');
    const existing = await this.prisma.tvet_equipment.findFirst({
      where: { id: equipmentId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('TVET equipment not found');
    return this.prisma.tvet_equipment.update({
      where: { id: equipmentId, tenant_id: tenantId },
      data: { status: dto.status, updated_at: new Date() },
    });
  }
}
