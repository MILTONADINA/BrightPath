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

  async getApiKeys() {
    const keys = await this.cache.get('system:apikeys');
    return (keys as Array<Record<string, unknown>>) || [];
  }

  async saveApiKeys(keys: Array<Record<string, unknown>>) {
    await this.cache.set('system:apikeys', keys);
    return { success: true };
  }
}
