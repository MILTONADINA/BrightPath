import { Injectable } from '@nestjs/common';
import { CacheService } from '../cache/cache.service';

@Injectable()
export class PlatformSettingsService {
  constructor(readonly cache: CacheService) {}

  // ===== SYSTEM SETTINGS (CACHE) =====

  async getMaintenanceConfig() {
    const config = await this.cache.get('system:maintenance');
    return (
      (config as Record<string, unknown>) || {
        enabled: false,
        message: 'System under maintenance',
        allowed_ips: [],
      }
    );
  }

  async saveMaintenanceConfig(config: Record<string, unknown>) {
    await this.cache.set('system:maintenance', config);
    return { success: true };
  }

  async getRateLimitConfigs() {
    const configs = await this.cache.get('system:ratelimits');
    return (configs as Array<Record<string, unknown>>) || [];
  }

  async saveRateLimitConfigs(configs: Array<Record<string, unknown>>) {
    await this.cache.set('system:ratelimits', configs);
    return { success: true };
  }

  /**
   * Patch a single rate-limit config item (matched by id) inside the cached
   * configs array. Rate-limit *configs* are cache-backed (the `rate_limit`
   * table is the runtime throttler counter, not admin config), so there is no
   * per-row DB update — we load, merge the matching item, and persist the array.
   */
  async updateRateLimitConfig(id: string, patch: Record<string, unknown>) {
    const configs = await this.getRateLimitConfigs();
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
    await this.cache.set('system:ratelimits', configs);
    return merged;
  }

  async getApiKeys() {
    const keys = await this.cache.get('system:apikeys');
    return (keys as Array<Record<string, unknown>>) || [];
  }

  async saveApiKeys(keys: Array<Record<string, unknown>>) {
    await this.cache.set('system:apikeys', keys);
    return { success: true };
  }
}
