/**
 * Tests for verification.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  generateVerificationCode,
  verifyEmailCode,
  resendVerificationCode,
} from '@/lib/api/verification';

const mockPost = vi.mocked(backendApi.post);
const challengeId = '22222222-2222-4222-8222-222222222222';

describe('Verification API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // generateVerificationCode
  // ============================================================================

  describe('generateVerificationCode', () => {
    it('generates a verification code successfully', async () => {
      const response = { success: true, challengeId, code: '123456', message: 'Code sent' };
      mockPost.mockResolvedValue({ data: response });

      const result = await generateVerificationCode('user-1', 'alice@example.com');
      expect(mockPost).toHaveBeenCalledWith('/auth/verification/generate', {
        userId: 'user-1',
        email: 'alice@example.com',
      });
      expect(result.success).toBe(true);
      expect(result.code).toBe('123456');
      expect(result.challengeId).toBe(challengeId);
    });

    it('returns failure when generation fails', async () => {
      const response = { success: false, error: 'Rate limit exceeded' };
      mockPost.mockResolvedValue({ data: response });

      const result = await generateVerificationCode('user-1', 'alice@example.com');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Rate limit exceeded');
    });

    it('propagates API errors', async () => {
      mockPost.mockRejectedValue(new Error('Network error'));
      await expect(generateVerificationCode('user-1', 'alice@example.com')).rejects.toThrow('Network error');
    });
  });

  // ============================================================================
  // verifyEmailCode
  // ============================================================================

  describe('verifyEmailCode', () => {
    it('verifies a valid code with exactly the challengeId DTO fields', async () => {
      const response = { success: true, message: 'Email verified' };
      mockPost.mockResolvedValue({ data: response });

      const result = await verifyEmailCode('user-1', 'alice@example.com', '123456', challengeId);
      expect(mockPost).toHaveBeenCalledWith('/auth/verification/verify', {
        userId: 'user-1',
        email: 'alice@example.com',
        code: '123456',
        challengeId,
      });
      expect(result.success).toBe(true);
    });

    it('returns failure with attempts remaining on wrong code', async () => {
      const response = { success: false, error: 'Invalid code', attempts_remaining: 2 };
      mockPost.mockResolvedValue({ data: response });

      const result = await verifyEmailCode('user-1', 'alice@example.com', '999999', challengeId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid code');
      expect(result.attempts_remaining).toBe(2);
    });

    it('returns failure when code is expired', async () => {
      const response = { success: false, error: 'Code expired', attempts_remaining: 0 };
      mockPost.mockResolvedValue({ data: response });

      const result = await verifyEmailCode('user-1', 'alice@example.com', '123456', challengeId);
      expect(result.success).toBe(false);
      expect(result.attempts_remaining).toBe(0);
    });

    it('propagates API errors', async () => {
      mockPost.mockRejectedValue(new Error('Server error'));
      await expect(verifyEmailCode('user-1', 'alice@example.com', '123456', challengeId)).rejects.toThrow('Server error');
    });
  });

  // ============================================================================
  // resendVerificationCode
  // ============================================================================

  describe('resendVerificationCode', () => {
    it('resends with exactly the challengeId DTO fields', async () => {
      const response = { success: true, message: 'Code resent to alice@example.com' };
      mockPost.mockResolvedValue({ data: response });

      const result = await resendVerificationCode('user-1', 'alice@example.com', challengeId);
      expect(mockPost).toHaveBeenCalledWith('/auth/verification/resend', {
        userId: 'user-1',
        email: 'alice@example.com',
        challengeId,
      });
      expect(result.success).toBe(true);
      expect(result.message).toContain('alice@example.com');
    });

    it('returns retry_after_seconds when rate limited', async () => {
      const response = { success: false, error: 'Too many requests', retry_after_seconds: 60 };
      mockPost.mockResolvedValue({ data: response });

      const result = await resendVerificationCode('user-1', 'alice@example.com', challengeId);
      expect(result.success).toBe(false);
      expect(result.retry_after_seconds).toBe(60);
    });

    it('handles missing email gracefully via API error', async () => {
      mockPost.mockRejectedValue(new Error('Email required'));
      await expect(resendVerificationCode('user-1', '', challengeId)).rejects.toThrow('Email required');
    });
  });
});
