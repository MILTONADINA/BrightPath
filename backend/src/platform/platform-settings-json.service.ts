import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Durable tenant-scoped key/value JSON store for platform-admin "settings"
 * pages (backup history, integration status, license/contract records, etc.).
 *
 * Backed by the public.platform_settings table (one row per tenant_id+key).
 * Unlike CacheService, this survives serverless cold starts. An absent key
 * returns null so the portal renders an honest empty state rather than
 * fabricated demo data.
 */
@Injectable()
export class PlatformSettingsJsonService {
  constructor(private readonly prisma: PrismaService) {}

  async getValue<T = unknown>(
    tenantId: string,
    key: string,
  ): Promise<T | null> {
    const row = await this.prisma.tenant_admin_settings.findUnique({
      where: { tenant_id_key: { tenant_id: tenantId, key } },
      select: { value: true },
    });
    return (row?.value as T) ?? null;
  }

  async setValue(
    tenantId: string,
    key: string,
    value: unknown,
  ): Promise<{ success: true }> {
    const json = (value ?? null) as object;
    await this.prisma.tenant_admin_settings.upsert({
      where: { tenant_id_key: { tenant_id: tenantId, key } },
      create: { tenant_id: tenantId, key, value: json },
      update: { value: json, updated_at: new Date() },
    });
    return { success: true };
  }
}
