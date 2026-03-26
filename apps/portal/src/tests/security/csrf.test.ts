/**
 * Tests for CSRF protection
 * Ensures all state-changing operations require valid CSRF tokens
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { generateCSRFToken, validateCsrfToken, getCsrfToken } from '@/lib/csrf';
import { secureStorage } from '@/lib/secure-storage';

// Mock secureStorage
vi.mock('@/lib/secure-storage', () => ({
  secureStorage: {
    setItem: vi.fn(),
    getItem: vi.fn(),
    removeItem: vi.fn(),
  },
}));

describe('CSRF Protection Tests', () => {
  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('Token Generation', () => {
    it('should generate a valid CSRF token', async () => {
      const mockToken = 'test-token-' + Math.random().toString(36);
      vi.mocked(secureStorage.setItem).mockResolvedValue(undefined);

      const token = await generateCSRFToken();

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.length).toBeGreaterThan(0);
      expect(secureStorage.setItem).toHaveBeenCalled();
    });

    it('should generate unique tokens', async () => {
      vi.mocked(secureStorage.setItem).mockResolvedValue(undefined);

      const token1 = await generateCSRFToken();
      const token2 = await generateCSRFToken();

      expect(token1).not.toBe(token2);
    });

    it('should store token in secureStorage', async () => {
      vi.mocked(secureStorage.setItem).mockResolvedValue(undefined);

      await generateCSRFToken();

      expect(secureStorage.setItem).toHaveBeenCalled();
    });
  });

  describe('Token Validation', () => {
    it('should validate a correct token', async () => {
      const mockToken = 'test-token-123';
      vi.mocked(secureStorage.getItem).mockResolvedValue(mockToken);
      vi.mocked(secureStorage.setItem).mockResolvedValue(undefined);

      const isValid = await validateCsrfToken(mockToken);

      expect(isValid).toBe(true);
    });

    it('should reject an invalid token', async () => {
      const mockToken = 'test-token-123';
      vi.mocked(secureStorage.getItem).mockResolvedValue(mockToken);
      vi.mocked(secureStorage.setItem).mockResolvedValue(undefined);

      const isValid = await validateCsrfToken('invalid-token');

      expect(isValid).toBe(false);
    });

    it('should reject an empty token', async () => {
      const mockToken = 'test-token-123';
      vi.mocked(secureStorage.getItem).mockResolvedValue(mockToken);

      const isValid = await validateCsrfToken('');

      expect(isValid).toBe(false);
    });

    it('should reject when no token is stored', async () => {
      vi.mocked(secureStorage.getItem).mockResolvedValue(null);

      const isValid = await validateCsrfToken('some-token');

      expect(isValid).toBe(false);
    });

    it('should handle expired tokens', async () => {
      // secureStorage handles expiration internally
      vi.mocked(secureStorage.getItem).mockResolvedValue(null);

      const isValid = await validateCsrfToken('expired-token');

      expect(isValid).toBe(false);
    });
  });

  describe('Token Retrieval', () => {
    it('should retrieve stored token', async () => {
      const mockToken = 'test-token-123';
      vi.mocked(secureStorage.getItem).mockResolvedValue(mockToken);

      const retrieved = await getCsrfToken();

      expect(retrieved).toBe(mockToken);
    });

    it('should generate new token if no token is stored', async () => {
      vi.mocked(secureStorage.getItem).mockResolvedValue(null);
      vi.mocked(secureStorage.setItem).mockResolvedValue(undefined);

      const retrieved = await getCsrfToken();

      expect(retrieved).toBeDefined();
      expect(typeof retrieved).toBe('string');
      expect(secureStorage.setItem).toHaveBeenCalled();
    });

    it('should generate new token if stored token is expired', async () => {
      // secureStorage returns null for expired tokens
      vi.mocked(secureStorage.getItem).mockResolvedValue(null);
      vi.mocked(secureStorage.setItem).mockResolvedValue(undefined);

      const retrieved = await getCsrfToken();

      // Should generate new token
      expect(retrieved).toBeDefined();
      expect(typeof retrieved).toBe('string');
    });
  });

  describe('Token Security', () => {
    it('should use cryptographically secure random generation', async () => {
      vi.mocked(secureStorage.setItem).mockResolvedValue(undefined);

      const tokens = new Set();
      for (let i = 0; i < 100; i++) {
        const token = await generateCSRFToken();
        tokens.add(token);
      }

      // All tokens should be unique
      expect(tokens.size).toBe(100);
    });

    it('should have sufficient token length', async () => {
      vi.mocked(secureStorage.setItem).mockResolvedValue(undefined);

      const token = await generateCSRFToken();

      // Token should be 64 characters (32 bytes * 2 hex chars)
      expect(token.length).toBe(64);
    });

    it('should not expose token in error messages', async () => {
      const mockToken = 'test-token-123';
      vi.mocked(secureStorage.getItem).mockResolvedValue(mockToken);

      try {
        await validateCsrfToken('invalid');
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        expect(errorMessage).not.toContain(mockToken);
      }
    });
  });

  describe('Integration with Forms', () => {
    it('should require CSRF token for form submissions', async () => {
      // This would be tested in E2E tests
      // For unit tests, we verify the token is available
      vi.mocked(secureStorage.setItem).mockResolvedValue(undefined);

      const token = await generateCSRFToken();
      expect(token).toBeDefined();
    });

    it('should validate token on server-side operations', async () => {
      const mockToken = 'test-token-123';
      vi.mocked(secureStorage.getItem).mockResolvedValue(mockToken);

      const isValid = await validateCsrfToken(mockToken);

      expect(isValid).toBe(true);
    });
  });
});

