import { Injectable } from '@nestjs/common';
import { CacheService } from '../cache/cache.service';
import { PrismaService } from '../prisma/prisma.service';
import { presentApiKeys } from './platform-settings-enforcement.helper';

/**
 * Read-only access to legacy platform API-key metadata. No request path accepts
 * these records as credentials; the reader exists only to identify historical
 * records without exposing secret material.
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

  /**
   * Secrets are stripped on the way out too: a plaintext `key` persisted by an
   * earlier release must not be re-served, and the record states that it
   * authenticates nothing.
   */
  async getApiKeys() {
    const keys = await this.readSetting('apikeys');
    return presentApiKeys((keys as Array<Record<string, unknown>>) || []);
  }
}
