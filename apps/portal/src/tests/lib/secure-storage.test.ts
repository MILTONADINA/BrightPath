import { describe, it, expect, beforeEach, vi } from 'vitest';
import { secureStorage } from '@/lib/secure-storage';

describe('secureStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('setItem and getItem', () => {
    it('should encrypt and decrypt data successfully', async () => {
      const testData = { name: 'Test User', role: 'admin' };
      
      await secureStorage.setItem('test-key', testData);
      const retrieved = await secureStorage.getItem('test-key');
      
      expect(retrieved).toEqual(testData);
    });

    it('should handle string values', async () => {
      await secureStorage.setItem('string-key', 'hello world');
      const retrieved = await secureStorage.getItem('string-key');
      
      expect(retrieved).toBe('hello world');
    });

    it('should handle number values', async () => {
      await secureStorage.setItem('number-key', 42);
      const retrieved = await secureStorage.getItem('number-key');
      
      expect(retrieved).toBe(42);
    });

    it('should return null for non-existent keys', async () => {
      const retrieved = await secureStorage.getItem('non-existent');
      expect(retrieved).toBeNull();
    });
  });

  describe('TTL expiry', () => {
    it('should return null after TTL expires', async () => {
      vi.useFakeTimers();
      
      await secureStorage.setItem('expiring-key', 'value', 1); // 1 minute TTL
      
      // Advance time by 2 minutes
      vi.advanceTimersByTime(2 * 60 * 1000);
      
      const retrieved = await secureStorage.getItem('expiring-key');
      expect(retrieved).toBeNull();
      
      vi.useRealTimers();
    });

    it('should return value before TTL expires', async () => {
      vi.useFakeTimers();
      
      await secureStorage.setItem('valid-key', 'value', 5); // 5 minute TTL
      
      // Advance time by 2 minutes
      vi.advanceTimersByTime(2 * 60 * 1000);
      
      const retrieved = await secureStorage.getItem('valid-key');
      expect(retrieved).toBe('value');
      
      vi.useRealTimers();
    });
  });

  describe('removeItem', () => {
    it('should remove item from storage', async () => {
      await secureStorage.setItem('remove-test', 'value');
      await secureStorage.removeItem('remove-test');
      
      const retrieved = await secureStorage.getItem('remove-test');
      expect(retrieved).toBeNull();
    });
  });

  describe('clear', () => {
    it('should clear all items when no prefix provided', async () => {
      await secureStorage.setItem('key1', 'value1');
      await secureStorage.setItem('key2', 'value2');
      
      await secureStorage.clear();
      
      const retrieved1 = await secureStorage.getItem('key1');
      const retrieved2 = await secureStorage.getItem('key2');
      
      expect(retrieved1).toBeNull();
      expect(retrieved2).toBeNull();
    });

    it('should clear only prefixed items when prefix provided', async () => {
      await secureStorage.setItem('prefix_key1', 'value1');
      await secureStorage.setItem('prefix_key2', 'value2');
      await secureStorage.setItem('other_key', 'value3');
      
      await secureStorage.clear('prefix_');
      
      const retrieved1 = await secureStorage.getItem('prefix_key1');
      const retrieved2 = await secureStorage.getItem('prefix_key2');
      const retrieved3 = await secureStorage.getItem('other_key');
      
      expect(retrieved1).toBeNull();
      expect(retrieved2).toBeNull();
      expect(retrieved3).toBe('value3');
    });
  });

  describe('hasItem', () => {
    it('should return true for existing non-expired items', async () => {
      await secureStorage.setItem('exists', 'value');
      const exists = await secureStorage.hasItem('exists');
      
      expect(exists).toBe(true);
    });

    it('should return false for non-existent items', async () => {
      const exists = await secureStorage.hasItem('does-not-exist');
      expect(exists).toBe(false);
    });

    it('should return false for expired items', async () => {
      vi.useFakeTimers();
      
      await secureStorage.setItem('expired', 'value', 1);
      vi.advanceTimersByTime(2 * 60 * 1000);
      
      const exists = await secureStorage.hasItem('expired');
      expect(exists).toBe(false);
      
      vi.useRealTimers();
    });
  });

  describe('encryption', () => {
    it('should not store plain text in localStorage', async () => {
      const sensitiveData = { password: 'super-secret-123' };
      await secureStorage.setItem('sensitive', sensitiveData);
      
      const rawStorage = localStorage.getItem('sensitive');
      expect(rawStorage).toBeTruthy();
      expect(rawStorage).not.toContain('super-secret-123');
      expect(rawStorage).not.toContain('password');
    });
  });
});
