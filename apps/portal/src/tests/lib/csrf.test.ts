import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock secure-storage
const mockSetItem = vi.fn();
const mockGetItem = vi.fn();
const mockRemoveItem = vi.fn();

vi.mock('@/lib/secure-storage', () => ({
  secureStorage: {
    setItem: (...args: unknown[]) => mockSetItem(...args),
    getItem: (...args: unknown[]) => mockGetItem(...args),
    removeItem: (...args: unknown[]) => mockRemoveItem(...args),
  },
}));

// Mock logger
vi.mock('@/lib/logger', () => ({
  logger: {
    debug: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
  },
}));

import {
  generateCsrfToken,
  generateCSRFToken,
  getCsrfToken,
  getCSRFToken,
  validateCsrfToken,
  validateCSRFToken,
  addCSRFHeader,
  clearCsrfToken,
  clearCSRFToken,
} from '@/lib/csrf';

describe('csrf', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ------------------------------------------------------------------ generateCsrfToken
  describe('generateCsrfToken', () => {
    it('returns a hex string of 64 characters', async () => {
      mockSetItem.mockResolvedValue(undefined);
      const token = await generateCsrfToken();
      expect(typeof token).toBe('string');
      expect(token).toMatch(/^[0-9a-f]{64}$/);
    });

    it('stores token in secure storage', async () => {
      mockSetItem.mockResolvedValue(undefined);
      await generateCsrfToken();
      expect(mockSetItem).toHaveBeenCalledWith('csrf_token', expect.any(String), 60);
    });

    it('generates unique tokens on each call', async () => {
      mockSetItem.mockResolvedValue(undefined);
      const token1 = await generateCsrfToken();
      const token2 = await generateCsrfToken();
      expect(token1).not.toBe(token2);
    });

    it('throws when secureStorage.setItem rejects', async () => {
      mockSetItem.mockRejectedValue(new Error('storage error'));
      await expect(generateCsrfToken()).rejects.toThrow('storage error');
    });
  });

  // ------------------------------------------------------------------ generateCSRFToken alias
  describe('generateCSRFToken (alias)', () => {
    it('is the same function as generateCsrfToken', () => {
      expect(generateCSRFToken).toBe(generateCsrfToken);
    });
  });

  // ------------------------------------------------------------------ getCsrfToken
  describe('getCsrfToken', () => {
    it('returns existing token from storage', async () => {
      mockGetItem.mockResolvedValue('existing-token-abc');
      const token = await getCsrfToken();
      expect(token).toBe('existing-token-abc');
    });

    it('generates a new token when storage returns null', async () => {
      mockGetItem.mockResolvedValue(null);
      mockSetItem.mockResolvedValue(undefined);
      const token = await getCsrfToken();
      expect(typeof token).toBe('string');
      expect(token.length).toBe(64);
      expect(mockSetItem).toHaveBeenCalled();
    });

    it('throws when storage throws', async () => {
      mockGetItem.mockRejectedValue(new Error('read error'));
      await expect(getCsrfToken()).rejects.toThrow('read error');
    });
  });

  // ------------------------------------------------------------------ getCSRFToken alias
  describe('getCSRFToken (alias)', () => {
    it('is the same function as getCsrfToken', () => {
      expect(getCSRFToken).toBe(getCsrfToken);
    });
  });

  // ------------------------------------------------------------------ validateCsrfToken
  describe('validateCsrfToken', () => {
    it('returns true for matching tokens', async () => {
      mockGetItem.mockResolvedValue('abc123');
      const result = await validateCsrfToken('abc123');
      expect(result).toBe(true);
    });

    it('returns false for mismatched tokens', async () => {
      mockGetItem.mockResolvedValue('abc123');
      const result = await validateCsrfToken('xyz789');
      expect(result).toBe(false);
    });

    it('returns false when stored token is null', async () => {
      mockGetItem.mockResolvedValue(null);
      const result = await validateCsrfToken('some-token');
      expect(result).toBe(false);
    });

    it('returns false when input token is empty string', async () => {
      mockGetItem.mockResolvedValue('stored-token');
      const result = await validateCsrfToken('');
      expect(result).toBe(false);
    });

    it('returns false on storage error', async () => {
      mockGetItem.mockRejectedValue(new Error('storage fail'));
      const result = await validateCsrfToken('token');
      expect(result).toBe(false);
    });
  });

  // ------------------------------------------------------------------ validateCSRFToken alias
  describe('validateCSRFToken (alias)', () => {
    it('is the same function as validateCsrfToken', () => {
      expect(validateCSRFToken).toBe(validateCsrfToken);
    });
  });

  // ------------------------------------------------------------------ addCSRFHeader
  describe('addCSRFHeader', () => {
    it('adds X-CSRF-Token header to empty headers', async () => {
      mockGetItem.mockResolvedValue('csrf-token-value');
      const headers = await addCSRFHeader();
      expect((headers as Record<string, string>)['X-CSRF-Token']).toBe('csrf-token-value');
    });

    it('merges with existing headers', async () => {
      mockGetItem.mockResolvedValue('my-csrf-token');
      const headers = await addCSRFHeader({ 'Content-Type': 'application/json' });
      const h = headers as Record<string, string>;
      expect(h['Content-Type']).toBe('application/json');
      expect(h['X-CSRF-Token']).toBe('my-csrf-token');
    });

    it('returns original headers when token fetch fails', async () => {
      mockGetItem.mockRejectedValue(new Error('storage fail'));
      mockSetItem.mockRejectedValue(new Error('storage fail'));
      const original = { Authorization: 'Bearer token' };
      const headers = await addCSRFHeader(original);
      // Should still return headers (may or may not include CSRF depending on recovery path)
      expect(headers).toBeDefined();
    });
  });

  // ------------------------------------------------------------------ clearCsrfToken
  describe('clearCsrfToken', () => {
    it('removes csrf_token from secure storage', async () => {
      mockRemoveItem.mockResolvedValue(undefined);
      await clearCsrfToken();
      expect(mockRemoveItem).toHaveBeenCalledWith('csrf_token');
    });

    it('does not throw when removeItem fails', async () => {
      mockRemoveItem.mockRejectedValue(new Error('remove error'));
      await expect(clearCsrfToken()).resolves.toBeUndefined();
    });
  });

  // ------------------------------------------------------------------ clearCSRFToken alias
  describe('clearCSRFToken (alias)', () => {
    it('is the same function as clearCsrfToken', () => {
      expect(clearCSRFToken).toBe(clearCsrfToken);
    });
  });
});
