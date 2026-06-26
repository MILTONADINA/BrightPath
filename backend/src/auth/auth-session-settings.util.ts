import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Persist the tenant-wide session policy into the real tenant_settings schema.
 *
 * Root-cause fix (audit F-…): the prior controller wrote raw SQL against
 * non-existent `key`/`value` columns with an invalid `ON CONFLICT (tenant_id,
 * key)`, so PATCH /auth/session-settings 500'd on every call. The actual table
 * has columns (tenant_id, setting_category, settings jsonb) with a unique
 * constraint on (tenant_id, setting_category). This type-safe model upsert
 * targets those real columns so the policy actually persists.
 */
export async function upsertSessionSettings(
  prisma: PrismaService,
  tenantId: string,
  data: object,
): Promise<void> {
  const settings = data as unknown as Prisma.InputJsonValue;
  await prisma.tenant_settings.upsert({
    where: {
      tenant_id_setting_category: {
        tenant_id: tenantId,
        setting_category: 'session_settings',
      },
    },
    create: {
      tenant_id: tenantId,
      setting_category: 'session_settings',
      settings,
    },
    update: { settings, updated_at: new Date() },
  });
}
