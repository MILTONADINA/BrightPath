import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const GLOBAL_CATEGORY = 'platform_json';
type SettingsTenantId = string | null | undefined;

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
    tenantId: SettingsTenantId,
    key: string,
  ): Promise<T | null> {
    if (tenantId === null || tenantId === undefined) {
      const row = await this.prisma.system_settings.findFirst({
        where: { tenant_id: null, category: GLOBAL_CATEGORY, key },
        select: { value: true },
      });
      return (row?.value as T) ?? null;
    }
    const row = await this.prisma.tenant_admin_settings.findUnique({
      where: { tenant_id_key: { tenant_id: tenantId, key } },
      select: { value: true },
    });
    return (row?.value as T) ?? null;
  }

  async setValue(
    tenantId: SettingsTenantId,
    key: string,
    value: unknown,
  ): Promise<{ success: true }> {
    const json = (value ?? null) as object;
    if (tenantId === null || tenantId === undefined) {
      await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${GLOBAL_CATEGORY}), hashtext(${key}))`;
        const existing = await tx.system_settings.findFirst({
          where: { tenant_id: null, category: GLOBAL_CATEGORY, key },
          select: { id: true },
        });
        if (existing) {
          await tx.system_settings.update({
            where: { id: existing.id, tenant_id: null },
            data: { value: json, updated_at: new Date() },
          });
        } else {
          await tx.system_settings.create({
            data: {
              tenant_id: null,
              category: GLOBAL_CATEGORY,
              key,
              value: json,
            },
          });
        }
      });
      return { success: true };
    }
    await this.prisma.tenant_admin_settings.upsert({
      where: { tenant_id_key: { tenant_id: tenantId, key } },
      create: { tenant_id: tenantId, key, value: json },
      update: { value: json, updated_at: new Date() },
    });
    return { success: true };
  }

  async upsertArrayItem(
    tenantId: SettingsTenantId,
    key: string,
    itemId: string,
    item: Record<string, unknown>,
  ): Promise<{ success: true }> {
    return this.mutateArray(tenantId, key, (items) => {
      const authored = { ...item, id: itemId };
      const index = items.findIndex((candidate) => candidate.id === itemId);
      if (index === -1) items.push(authored);
      else items[index] = authored;
      return items;
    });
  }

  async deleteArrayItem(
    tenantId: SettingsTenantId,
    key: string,
    itemId: string,
  ): Promise<{ success: true }> {
    return this.mutateArray(tenantId, key, (items) =>
      items.filter((candidate) => candidate.id !== itemId),
    );
  }

  private async mutateArray(
    tenantId: SettingsTenantId,
    key: string,
    mutate: (
      items: Array<Record<string, unknown>>,
    ) => Array<Record<string, unknown>>,
  ): Promise<{ success: true }> {
    await this.prisma.$transaction(async (tx) => {
      const lockScope = tenantId ?? GLOBAL_CATEGORY;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockScope}), hashtext(${key}))`;
      const global = tenantId === null || tenantId === undefined;
      const tenantRow = global
        ? null
        : await tx.tenant_admin_settings.findUnique({
            where: { tenant_id_key: { tenant_id: tenantId, key } },
            select: { value: true },
          });
      const globalRow = global
        ? await tx.system_settings.findFirst({
            where: { tenant_id: null, category: GLOBAL_CATEGORY, key },
            select: { id: true, value: true },
          })
        : null;
      const row = tenantRow ?? globalRow;
      const current = row?.value ?? [];
      if (!Array.isArray(current)) {
        throw new ConflictException('Setting is not an array');
      }
      const next = mutate(
        current.map((entry) => {
          if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
            throw new ConflictException(
              'Stored array contains an invalid item',
            );
          }
          return { ...(entry as Record<string, unknown>) };
        }),
      );
      if (!global) {
        await tx.tenant_admin_settings.upsert({
          where: { tenant_id_key: { tenant_id: tenantId, key } },
          create: {
            tenant_id: tenantId,
            key,
            value: next as Prisma.InputJsonValue,
          },
          update: {
            value: next as Prisma.InputJsonValue,
            updated_at: new Date(),
          },
        });
      } else if (globalRow) {
        await tx.system_settings.update({
          where: { id: globalRow.id, tenant_id: null },
          data: {
            value: next as Prisma.InputJsonValue,
            updated_at: new Date(),
          },
        });
      } else {
        await tx.system_settings.create({
          data: {
            tenant_id: null,
            category: GLOBAL_CATEGORY,
            key,
            value: next as Prisma.InputJsonValue,
          },
        });
      }
    });
    return { success: true };
  }
}
