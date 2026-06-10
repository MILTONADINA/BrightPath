import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Write-side service for tenant-scoped system settings and the caller's own
 * tenant localization. tenant_id is always supplied by the controller from the
 * JWT — never from the request body.
 */
@Injectable()
export class SettingsSystemService {
  constructor(private readonly prisma: PrismaService) {}

  /** Upsert a single system_settings row for the tenant. */
  upsertSystemSetting(
    tenantId: string,
    key: string,
    value: Record<string, unknown>,
    category = 'general',
    updatedBy?: string,
  ) {
    const json = value as Prisma.InputJsonValue;
    return this.prisma.system_settings.upsert({
      where: {
        tenant_id_category_key: { tenant_id: tenantId, category, key },
      },
      update: { value: json, updated_by: updatedBy, updated_at: new Date() },
      create: {
        tenant_id: tenantId,
        category,
        key,
        value: json,
        updated_by: updatedBy,
      },
    });
  }

  /**
   * Patch the caller's own tenant localization. `settings` is shallow-merged
   * into the existing JSON so partial updates don't clobber other keys.
   */
  async updateLocalization(
    tenantId: string,
    data: {
      timezone?: string;
      currency?: string;
      settings?: Record<string, unknown>;
    },
  ) {
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const update: Prisma.tenantsUpdateInput = { updated_at: new Date() };
    if (data.timezone !== undefined) update.timezone = data.timezone;
    if (data.currency !== undefined) update.currency = data.currency;
    if (data.settings !== undefined) {
      const current =
        tenant.settings && typeof tenant.settings === 'object'
          ? (tenant.settings as Record<string, unknown>)
          : {};
      update.settings = {
        ...current,
        ...data.settings,
      } as Prisma.InputJsonValue;
    }

    return this.prisma.tenants.update({
      where: { id: tenantId },
      data: update,
    });
  }
}
