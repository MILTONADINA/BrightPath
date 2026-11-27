import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTvetEquipmentDto } from './dto/misc-misc.dto';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';

/**
 * TVET workshop equipment (tvet_equipment) and its maintenance log
 * (tvet_equipment_maintenance). Distinct from science-lab equipment. Tenant is
 * resolved from the caller's profile.
 */
@Injectable()
export class MiscTvetEquipmentService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  async list(userId: string, workshopId?: string) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.tvet_equipment.findMany({
      where: {
        tenant_id: tenantId,
        ...(workshopId ? { workshop_id: workshopId } : {}),
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async create(userId: string, dto: CreateTvetEquipmentDto) {
    const tenantId = await this.resolveTenant(userId);
    // Idempotency: (tenant_id, asset_code) is the natural key — a re-submit of
    // the same physical asset must not stack duplicate equipment rows. On a hit
    // return the existing row rather than creating a second one.
    return withNaturalKeyLock(
      this.prisma,
      'tvet-equipment',
      [tenantId, dto.asset_code],
      async (tx) => {
        const existing = await tx.tvet_equipment.findFirst({
          where: { tenant_id: tenantId, asset_code: dto.asset_code },
        });
        if (existing) return existing;
        return tx.tvet_equipment.create({
          data: {
            tenant_id: tenantId,
            name: dto.name,
            asset_code: dto.asset_code,
            workshop_id: dto.workshop_id ?? null,
            status: dto.status ?? 'operational',
          },
        });
      },
    );
  }

  async logMaintenance(userId: string, equipmentId: string, notes: string) {
    const tenantId = await this.resolveTenant(userId);
    const equipment = await this.prisma.tvet_equipment.findFirst({
      where: { id: equipmentId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!equipment) {
      throw new NotFoundException('TVET equipment not found');
    }
    return this.prisma.tvet_equipment_maintenance.create({
      data: {
        tenant_id: tenantId,
        equipment_id: equipmentId,
        notes,
      },
    });
  }
}
