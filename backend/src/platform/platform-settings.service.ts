import { Injectable } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class PlatformSettingsService {
  constructor(readonly redis: RedisService) {}

  // ===== SYSTEM SETTINGS (REDIS) =====

  async getMaintenanceConfig() {
    const config = await this.redis.get('system:maintenance');
    return (
      (config as Record<string, unknown>) || {
        enabled: false,
        message: 'System under maintenance',
        allowed_ips: [],
      }
    );
  }

  async saveMaintenanceConfig(config: Record<string, unknown>) {
    await this.redis.set('system:maintenance', config);
    return { success: true };
  }

  async getRateLimitConfigs() {
    const configs = await this.redis.get('system:ratelimits');
    return (configs as Array<Record<string, unknown>>) || [];
  }

  async saveRateLimitConfigs(configs: Array<Record<string, unknown>>) {
    await this.redis.set('system:ratelimits', configs);
    return { success: true };
  }

  async getApiKeys() {
    const keys = await this.redis.get('system:apikeys');
    return (keys as Array<Record<string, unknown>>) || [];
  }

  async saveApiKeys(keys: Array<Record<string, unknown>>) {
    await this.redis.set('system:apikeys', keys);
    return { success: true };
  }
}
