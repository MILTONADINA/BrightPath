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
    // Mock crypto to fail
    const originalSubtle = window.crypto.subtle;
    Object.defineProperty(window.crypto, 'subtle', {
      value: {
        ...originalSubtle,
        encrypt: vi.fn().mockRejectedValue(new Error('Encryption failed'))
      },
      writable: true
    });

    await expect(
      secureStorage.setItem('fail-key', { data: 'test' })
    ).rejects.toThrow();

    // Restore
    Object.defineProperty(window.crypto, 'subtle', {
      value: originalSubtle,
      writable: true
    });
  });
});
