/**
 * Extended tests for secure-storage.ts
 *
 * Covers secureStorage.setItem, getItem, removeItem, clear, hasItem methods
 * in both DEV and non-DEV modes, expiry, and error paths.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

// We test the DEV fallback paths since JSDOM has no Web Crypto SubtleCrypto
// Import after mocks are set up
import { secureStorage } from '@/lib/secure-storage';

describe('secureStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('setItem / getItem (DEV unencrypted fallback)', () => {
    it('stores and retrieves a string value', async () => {
      await secureStorage.setItem('test-key', 'hello');
      const value = await secureStorage.getItem<string>('test-key');
      expect(value).toBe('hello');
    });

    it('stores and retrieves an object value', async () => {
      const obj = { name: 'test', count: 42 };
      await secureStorage.setItem('obj-key', obj);
      const value = await secureStorage.getItem<typeof obj>('obj-key');
      expect(value).toEqual(obj);
    });

    it('stores and retrieves a number value', async () => {
      await secureStorage.setItem('num-key', 123);
      const value = await secureStorage.getItem<number>('num-key');
      expect(value).toBe(123);
    });

    it('stores and retrieves a boolean value', async () => {
      await secureStorage.setItem('bool-key', true);
      const value = await secureStorage.getItem<boolean>('bool-key');
      expect(value).toBe(true);
    });

    it('returns null for non-existent key', async () => {
      const value = await secureStorage.getItem('no-key');
      expect(value).toBeNull();
    });
  });

  describe('expiry handling', () => {
    it('returns value before expiry', async () => {
      await secureStorage.setItem('exp-key', 'data', 60); // 60 minutes
      const value = await secureStorage.getItem<string>('exp-key');
      expect(value).toBe('data');
    });

    it('returns null after expiry', async () => {
      vi.useFakeTimers();
      await secureStorage.setItem('expired-key', 'old-data', 1); // 1 minute TTL
      // Advance past expiry
      vi.advanceTimersByTime(2 * 60 * 1000);
      const value = await secureStorage.getItem<string>('expired-key');
      expect(value).toBeNull();
      vi.useRealTimers();
    });

    it('removes expired items from storage', async () => {
      vi.useFakeTimers();
      await secureStorage.setItem('exp-remove', 'old', 1); // 1 minute TTL
      // Advance past expiry
      vi.advanceTimersByTime(2 * 60 * 1000);
      await secureStorage.getItem('exp-remove');
      // The key should be removed after reading expired item
      expect(localStorage.getItem('exp-remove')).toBeNull();
      vi.useRealTimers();
    });
  });

  describe('removeItem', () => {
    it('removes an existing key', async () => {
      await secureStorage.setItem('rm-key', 'value');
      expect(localStorage.getItem('rm-key')).not.toBeNull();

      await secureStorage.removeItem('rm-key');
      expect(localStorage.getItem('rm-key')).toBeNull();
    });

    it('does not throw for non-existent key', async () => {
      await expect(secureStorage.removeItem('nonexistent')).resolves.not.toThrow();
    });
  });

  describe('clear', () => {
    it('clears all items when no prefix given', async () => {
      await secureStorage.setItem('a', 1);
      await secureStorage.setItem('b', 2);
      expect(localStorage.length).toBeGreaterThan(0);

      await secureStorage.clear();
      expect(localStorage.length).toBe(0);
    });

    it('clears only items with specified prefix', async () => {
      localStorage.setItem('rate_limit_login', 'x');
      localStorage.setItem('rate_limit_signup', 'y');
      localStorage.setItem('user_data', 'z');

      await secureStorage.clear('rate_limit_');

      expect(localStorage.getItem('rate_limit_login')).toBeNull();
      expect(localStorage.getItem('rate_limit_signup')).toBeNull();
      expect(localStorage.getItem('user_data')).toBe('z');
    });
  });

  describe('hasItem', () => {
    it('returns true for existing non-expired item', async () => {
      await secureStorage.setItem('has-key', 'value');
      const has = await secureStorage.hasItem('has-key');
      expect(has).toBe(true);
    });

    it('returns false for non-existent item', async () => {
      const has = await secureStorage.hasItem('no-has-key');
      expect(has).toBe(false);
    });

    it('returns false for expired item', async () => {
      const expired = {
        value: 'x',
        timestamp: Date.now() - 120000,
        expiry: Date.now() - 1000,
      };
      localStorage.setItem('has-expired', JSON.stringify(expired));

      const has = await secureStorage.hasItem('has-expired');
      expect(has).toBe(false);
    });
  });

  describe('setItem with TTL', () => {
    it('TTL item is retrievable before expiry', async () => {
      await secureStorage.setItem('ttl-key', 'data', 30); // 30 minutes
      // Data is encrypted in localStorage, so we verify via getItem
      const value = await secureStorage.getItem<string>('ttl-key');
      expect(value).toBe('data');
    });

    it('TTL item returns null after expiry', async () => {
      vi.useFakeTimers();
      await secureStorage.setItem('ttl-exp', 'data', 1); // 1 minute
      vi.advanceTimersByTime(2 * 60 * 1000); // 2 minutes
      const value = await secureStorage.getItem<string>('ttl-exp');
      expect(value).toBeNull();
      vi.useRealTimers();
    });

    it('no-TTL item persists indefinitely', async () => {
      vi.useFakeTimers();
      await secureStorage.setItem('no-ttl', 'data');
      vi.advanceTimersByTime(24 * 60 * 60 * 1000); // 24 hours
      const value = await secureStorage.getItem<string>('no-ttl');
      expect(value).toBe('data');
      vi.useRealTimers();
    });
  });

  describe('getItem with malformed data', () => {
    it('returns null for corrupted encrypted data', async () => {
      // Store something that looks like base64 but is not valid encrypted data
      localStorage.setItem('bad-data', btoa('corrupted-data-not-valid-aes-gcm'));
      const value = await secureStorage.getItem('bad-data');
      // Decryption should fail, returning null
      expect(value).toBeNull();
    });
  });
});
