/**
 * Tests for otpService.ts
 *
 * Mocks backendApi, config, and OTPProvider to test OTPService methods.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('@/lib/config', () => ({
  getConfig: vi.fn(() => ({
    communication: {
      sms: {
        enabled: false,
        provider: 'africas_talking',
      },
    },
  })),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import { OTPService } from '@/lib/auth/otpService';

const mockPost = vi.mocked(backendApi.post);
const mockGet = vi.mocked(backendApi.get);

describe('OTPService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // sendOTP - no providers configured
  // ============================================================================

  describe('sendOTP (no providers)', () => {
    it('returns failure when no SMS providers are configured', async () => {
      const service = new OTPService();
      const result = await service.sendOTP('+254700000000');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Failed to send OTP. Please try again later.');
    });
  });

  // ============================================================================
  // verifyOTP
  // ============================================================================

  describe('verifyOTP', () => {
    const service = new OTPService();

    it('verifies a valid OTP code via backend', async () => {
      mockPost.mockResolvedValue({ data: { success: true } });
      const result = await service.verifyOTP('verification-id-1', '123456');
      expect(mockPost).toHaveBeenCalledWith('/auth/otp/verify', {
        verificationId: 'verification-id-1',
        code: '123456',
      });
      expect(result.success).toBe(true);
    });

    it('returns failure when backend says code is wrong', async () => {
      mockPost.mockResolvedValue({ data: { success: false, error: 'Invalid code' } });
      const result = await service.verifyOTP('verification-id-1', '000000');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid code');
    });

    it('returns failure when backend returns null data', async () => {
      mockPost.mockResolvedValue({ data: null });
      const result = await service.verifyOTP('verification-id-1', '123456');
      expect(result.success).toBe(false);
    });

    it('returns failure when backend throws', async () => {
      mockPost.mockRejectedValue(new Error('Network error'));
      const result = await service.verifyOTP('verification-id-1', '123456');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Verification failed. Please try again.');
    });
  });

  // ============================================================================
  // isPhoneVerified
  // ============================================================================

  describe('isPhoneVerified', () => {
    const service = new OTPService();

    it('returns true when phone is verified', async () => {
      mockGet.mockResolvedValue({ data: { phone_verified: true } });
      const result = await service.isPhoneVerified('user-1');
      expect(mockGet).toHaveBeenCalledWith('/auth/otp/phone-verified/user-1');
      expect(result).toBe(true);
    });

    it('returns false when phone is not verified', async () => {
      mockGet.mockResolvedValue({ data: { phone_verified: false } });
      const result = await service.isPhoneVerified('user-1');
      expect(result).toBe(false);
    });

    it('returns false when backend throws', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      const result = await service.isPhoneVerified('user-1');
      expect(result).toBe(false);
    });

    it('returns false when data is missing phone_verified field', async () => {
      mockGet.mockResolvedValue({ data: {} });
      const result = await service.isPhoneVerified('user-1');
      expect(result).toBe(false);
    });
  });

  // ============================================================================
  // markPhoneVerified
  // ============================================================================

  describe('markPhoneVerified', () => {
    const service = new OTPService();

    it('marks phone as verified via backend', async () => {
      mockPost.mockResolvedValue({ data: { success: true } });
      await service.markPhoneVerified('user-1', '+254700000000');
      expect(mockPost).toHaveBeenCalledWith('/auth/otp/mark-phone-verified', {
        userId: 'user-1',
        phone: '+254700000000',
      });
    });

    it('propagates API errors', async () => {
      mockPost.mockRejectedValue(new Error('Forbidden'));
      await expect(service.markPhoneVerified('user-1', '+254700000000')).rejects.toThrow('Forbidden');
    });
  });
});
