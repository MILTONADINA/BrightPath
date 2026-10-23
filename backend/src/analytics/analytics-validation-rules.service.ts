import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateValidationRulesDto } from './dto/update-validation-rules.dto';

/**
 * Write side for the admin Validation-Settings screen. The read
 * (StatsDashboardService.fetchValidationRules) loads system_settings
 * key='validation_rules'; this persists it back, tenant-scoped from the JWT,
 * so the settings survive a reload instead of being silently dropped by a
 * no-op stub. No new table: system_settings is the existing KV store, keyed
 * by its @@unique([tenant_id, category, key]).
 */
@Injectable()
export class AnalyticsValidationRulesService {
  constructor(private prisma: PrismaService) {}

  private async getTenantId(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    // Never upsert system_settings under an empty tenant: fail closed.
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  async update(userId: string, rules: UpdateValidationRulesDto) {
    const tenantId = await this.getTenantId(userId);
    const value = rules as unknown as Prisma.InputJsonValue;
    await this.prisma.system_settings.upsert({
      where: {
        tenant_id_category_key: {
          tenant_id: tenantId,
          category: 'validation',
          key: 'validation_rules',
        },
      },
      create: {
        tenant_id: tenantId,
        category: 'validation',
        key: 'validation_rules',
        value,
        updated_by: userId,
      },
      update: { value, updated_by: userId, updated_at: new Date() },
    });
    return rules;
  }
}
