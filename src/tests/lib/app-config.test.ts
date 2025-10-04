import { describe, it, expect, beforeEach } from 'vitest';
import { initializeAppConfig, getAppConfig, updateAppConfig } from '@/lib/app-config';

describe('App Configuration', () => {
  beforeEach(() => {
    // Reset to defaults before each test
    initializeAppConfig();
  });

  describe('initializeAppConfig', () => {
    it('should return default configuration', () => {
      const config = initializeAppConfig();
      
      expect(config.cache.cleanupIntervalMs).toBe(300000);
      expect(config.websocket.maxReconnectAttempts).toBe(5);
      expect(config.ui.debounceMs).toBe(300);
      expect(config.retry.maxRetries).toBe(3);
      expect(config.db.queryLimit).toBe(1000);
      expect(config.auth.resendCooldownMs).toBe(60000);
    });

    it('should merge overrides with defaults', () => {
      const config = initializeAppConfig({
        cache: { cleanupIntervalMs: 60000, defaultTtlMs: 300000 },
        ui: { debounceMs: 500, throttleMs: 100, phonePlaceholder: '+254 7XX XXX XXX' },
      });
      
      expect(config.cache.cleanupIntervalMs).toBe(60000);
      expect(config.ui.debounceMs).toBe(500);
      expect(config.retry.maxRetries).toBe(3); // Should keep default
    });

    it('should validate configuration schema', () => {
      const config = initializeAppConfig({
        cache: { cleanupIntervalMs: 30000, defaultTtlMs: 300000 }, // Less than min
      });
      
      // Should fall back to defaults if validation fails
      expect(config.cache.cleanupIntervalMs).toBe(300000);
    });
  });

  describe('getAppConfig', () => {
    it('should return current active configuration', () => {
      initializeAppConfig({ ui: { debounceMs: 200, throttleMs: 100, phonePlaceholder: '+254 7XX XXX XXX' } });
      const config = getAppConfig();
      
      expect(config.ui.debounceMs).toBe(200);
    });
  });

  describe('updateAppConfig', () => {
    it('should update configuration at runtime', () => {
      const updated = updateAppConfig({
        retry: { maxRetries: 5, baseDelayMs: 2000 },
      });
      
      expect(updated.retry.maxRetries).toBe(5);
      expect(updated.retry.baseDelayMs).toBe(2000);
    });

    it('should validate updates', () => {
      const config = updateAppConfig({
        db: { queryLimit: 50000, batchSize: 100 }, // Exceeds max
      });
      
      // Should keep previous valid config if validation fails
      expect(config.db.queryLimit).toBe(1000);
    });
  });

  describe('validation rules', () => {
    it('should enforce minimum values', () => {
      const config = initializeAppConfig({
        cache: { cleanupIntervalMs: 0, defaultTtlMs: 300000 }, // Below minimum
      });
      
      expect(config.cache.cleanupIntervalMs).toBe(300000); // Fallback to default
    });

    it('should enforce maximum values', () => {
      const config = initializeAppConfig({
        websocket: { 
          maxReconnectAttempts: 100, // Exceeds max of 20
          maxReconnectDelayMs: 30000,
          reconnectBaseDelayMs: 1000
        },
      });
      
      expect(config.websocket.maxReconnectAttempts).toBe(5); // Fallback to default
    });

    it('should enforce string lengths', () => {
      const config = initializeAppConfig({
        currency: { default: 'USD12', supported: ['KES', 'USD', 'GBP', 'EUR'] }, // Too long
      });
      
      expect(config.currency.default).toBe('KES'); // Fallback to default
    });
  });
});
