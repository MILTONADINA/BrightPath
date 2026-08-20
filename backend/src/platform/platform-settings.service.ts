import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CacheService } from '../cache/cache.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  presentApiKeys,
  presentRateLimitConfig,
  presentRateLimitConfigs,
  sanitiseApiKeysForStorage,
} from './platform-settings-enforcement.helper';

/**
 * Platform-global admin config (maintenance, rate-limit configs, API keys).
 *
 * R65: these were persisted ONLY to the in-process CacheService (a per-instance
 * Map) — on Vercel serverless a save landed in one instance's Map and the next
 * read hit a cold/other instance → the config silently vanished (writes were
 * effectively no-ops in production). Now DURABLY persisted to system_settings
 * (tenant_id = null for platform-global rows), with the cache kept only as a
 * best-effort read-through. tenant_id is NULLABLE so the NULL breaks the
 * @@unique([tenant_id, category, key]) upsert path → find-then-update-or-create.
 */
const PLATFORM = 'platform';

@Injectable()
export class PlatformSettingsService {
  constructor(
    readonly cache: CacheService,
    private readonly prisma: PrismaService,
  ) {}

  /** Read a platform-global setting: cache read-through over the durable DB row. */
  private async readSetting(key: string): Promise<unknown> {
    const cacheKey = `system:${key}`;
    const cached = await this.cache.get(cacheKey);
    if (cached !== undefined && cached !== null) return cached;
    const row = await this.prisma.system_settings.findFirst({
      where: { tenant_id: null, category: PLATFORM, key },
      select: { value: true },
    });
    if (row) await this.cache.set(cacheKey, row.value);
    return row?.value ?? null;
  }

  /** Durably persist a platform-global setting (DB), then refresh the cache. */
  private async writeSetting(key: string, value: unknown): Promise<void> {
    const json = value as Prisma.InputJsonValue;
    const existing = await this.prisma.system_settings.findFirst({
      where: { tenant_id: null, category: PLATFORM, key },
      select: { id: true },
    });
    if (existing) {
      await this.prisma.system_settings.update({
        where: { id: existing.id },
        data: { value: json, updated_at: new Date() },
      });
    } else {
      await this.prisma.system_settings.create({
        data: { tenant_id: null, category: PLATFORM, key, value: json },
      });
    }
    await this.cache.set(`system:${key}`, value);
  }

  async getMaintenanceConfig() {
    const config = await this.readSetting('maintenance');
    return (
      (config as Record<string, unknown>) || {
        enabled: false,
        message: 'System under maintenance',
        allowed_ips: [],
      }
    );
  }

  async saveMaintenanceConfig(config: Record<string, unknown>) {
    await this.writeSetting('maintenance', config);
    return { success: true };
  }

  /** The stored array exactly as authored — the write path's source of truth. */
  private async readRateLimitConfigs(): Promise<
    Array<Record<string, unknown>>
  > {
    const configs = await this.readSetting('ratelimits');
    return (configs as Array<Record<string, unknown>>) || [];
  }

  /**
   * Nothing throttles requests from these rows — AppThrottlerGuard does, from
   * env-configured tiers — so each returned item states `enforced: false`
   * rather than let the editor infer a live limit from a successful save.
   */
  async getRateLimitConfigs() {
    return presentRateLimitConfigs(await this.readRateLimitConfigs());
  }

  async saveRateLimitConfigs(configs: Array<Record<string, unknown>>) {
    await this.writeSetting('ratelimits', configs);
    return { success: true };
  }

  /**
   * Patch a single rate-limit config item (matched by id): load, merge the
   * matching item, and persist the whole array durably.
   */
  async updateRateLimitConfig(id: string, patch: Record<string, unknown>) {
    const configs = await this.readRateLimitConfigs();
    const idx = configs.findIndex((c) => c.id === id);
    if (idx === -1) {
      return null;
    }
    const merged = {
      ...configs[idx],
      ...patch,
      id,
      updated_at: new Date().toISOString(),
    };
    configs[idx] = merged;
    await this.writeSetting('ratelimits', configs);
    return presentRateLimitConfig(merged);
  }

  /**
   * Secrets are stripped on the way out too: a plaintext `key` persisted by an
   * earlier release must not be re-served, and the record states that it
   * authenticates nothing.
   */
  async getApiKeys() {
    const keys = await this.readSetting('apikeys');
    return presentApiKeys((keys as Array<Record<string, unknown>>) || []);
  }

  /**
   * SaveApiKeysDto permits a raw `key`, and persisting the submitted array
   * verbatim wrote that plaintext credential into system_settings and the
   * read-through cache. Only non-secret, administrator-AUTHORED metadata is
   * stored: this is a replace-list endpoint fed by the GET response, so the
   * server-computed enforcement label comes back on every save and is dropped
   * here rather than frozen into the durable row.
   */
  async saveApiKeys(keys: Array<Record<string, unknown>>) {
    await this.writeSetting('apikeys', sanitiseApiKeysForStorage(keys));
    return { success: true };
  }
}
