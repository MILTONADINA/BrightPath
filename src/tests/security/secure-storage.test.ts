/**
 * Tests for secure storage with AES-GCM encryption
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { secureStorage } from '@/lib/secure-storage';

describe('SecureStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('should encrypt and store data', async () => {
    const testData = { user: 'test', token: 'secret123' };
    await secureStorage.setItem('test-key', testData);
    
    const stored = localStorage.getItem('test-key');
    expect(stored).toBeTruthy();
    expect(stored).not.toContain('secret123'); // Should be encrypted
  });

  it('should decrypt and retrieve data', async () => {
    const testData = { user: 'test', value: 42 };
    await secureStorage.setItem('test-key', testData);
    
    const retrieved = await secureStorage.getItem('test-key');
    expect(retrieved).toEqual(testData);
  });

  it('should handle expiry correctly', async () => {
    const testData = { temp: 'data' };
    await secureStorage.setItem('expiry-key', testData, 0.01); // 0.01 minutes = 600ms
    
    // Should exist immediately
    const immediate = await secureStorage.getItem('expiry-key');
    expect(immediate).toEqual(testData);
    
    // Wait for expiry
    await new Promise(resolve => setTimeout(resolve, 700));
    
    const expired = await secureStorage.getItem('expiry-key');
    expect(expired).toBeNull();
  });

  it('should handle non-existent keys', async () => {
    const result = await secureStorage.getItem('non-existent');
    expect(result).toBeNull();
  });

  it('should remove items correctly', async () => {
    await secureStorage.setItem('remove-key', { data: 'test' });
    expect(await secureStorage.hasItem('remove-key')).toBe(true);
    
    secureStorage.removeItem('remove-key');
    expect(await secureStorage.hasItem('remove-key')).toBe(false);
  });

  it('should clear only prefixed items', async () => {
    await secureStorage.setItem('rate_limit_api', { count: 1 });
    await secureStorage.setItem('rate_limit_login', { count: 2 });
    await secureStorage.setItem('user_session', { token: 'abc' });
    
    secureStorage.clear('rate_limit_');
    
    expect(await secureStorage.hasItem('rate_limit_api')).toBe(false);
    expect(await secureStorage.hasItem('rate_limit_login')).toBe(false);
    expect(await secureStorage.hasItem('user_session')).toBe(true);
  });

  it('should handle encryption failures gracefully', async () => {
    // Ensure encryption key is set for this test
    const originalKey = import.meta.env.VITE_STORAGE_ENCRYPTION_KEY;
    process.env.VITE_STORAGE_ENCRYPTION_KEY = 'test-encryption-key-32-characters-long';
    
    // Mock crypto to fail
    const originalSubtle = window.crypto.subtle;
    Object.defineProperty(window.crypto, 'subtle', {
      value: {
        ...originalSubtle,
        encrypt: vi.fn().mockRejectedValue(new Error('Encryption failed'))
      },
      writable: true,
      configurable: true
    });

    // In dev mode, it will fallback to unencrypted storage
    // In production mode, it should throw
    // Since we're in test mode (which is like dev), it will use fallback
    // So we test that it doesn't throw and stores the data
    await secureStorage.setItem('fail-key', { data: 'test' });
    
    // Verify data was stored (even if unencrypted in dev/test mode)
    const stored = localStorage.getItem('fail-key');
    expect(stored).toBeTruthy();

    // Restore
    Object.defineProperty(window.crypto, 'subtle', {
      value: originalSubtle,
      writable: true,
      configurable: true
    });
    
    if (originalKey) {
      process.env.VITE_STORAGE_ENCRYPTION_KEY = originalKey;
    } else {
      delete process.env.VITE_STORAGE_ENCRYPTION_KEY;
    }
  });
});
