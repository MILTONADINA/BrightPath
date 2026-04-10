/**
 * Tests for OTPProvider.ts
 *
 * Tests AfricasTalkingOTPProvider, InfobipOTPProvider, and OTPManager classes.
 * Uses fetch mock via vi.stubGlobal.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  AfricasTalkingOTPProvider,
  InfobipOTPProvider,
  OTPManager,
} from '@/lib/auth/OTPProvider';

describe('OTPProvider', () => {
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // ============================================================================
  // AfricasTalkingOTPProvider
  // ============================================================================

  describe('AfricasTalkingOTPProvider', () => {
    const provider = new AfricasTalkingOTPProvider('test-api-key', 'test-username', 'SchoolHub');

    describe('sendOTP', () => {
      it('returns success when statusCode is 101', async () => {
        mockFetch.mockResolvedValue({
          ok: true,
          json: async () => ({
            SMSMessageData: {
              Recipients: [{ statusCode: 101, status: 'Success' }],
            },
          }),
        });

        const result = await provider.sendOTP('+254700000000', '123456');
        expect(result.success).toBe(true);
        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.africastalking.com/version1/messaging',
          expect.objectContaining({ method: 'POST' })
        );
      });

      it('returns failure when statusCode is not 101', async () => {
        mockFetch.mockResolvedValue({
          ok: true,
          json: async () => ({
            SMSMessageData: {
              Recipients: [{ statusCode: 999, status: 'Failed' }],
            },
          }),
        });

        const result = await provider.sendOTP('+254700000000', '123456');
        expect(result.success).toBe(false);
        expect(result.error).toBe('Failed');
      });

      it('returns failure when no recipients returned', async () => {
        mockFetch.mockResolvedValue({
          ok: true,
          json: async () => ({ SMSMessageData: { Recipients: [] } }),
        });

        const result = await provider.sendOTP('+254700000000', '123456');
        expect(result.success).toBe(false);
        expect(result.error).toBe('Failed to send OTP');
      });

      it('returns failure when fetch returns non-ok response', async () => {
        mockFetch.mockResolvedValue({
          ok: false,
          statusText: 'Bad Request',
        });

        const result = await provider.sendOTP('+254700000000', '123456');
        expect(result.success).toBe(false);
        expect(result.error).toContain("Africa's Talking API Error");
      });

      it('returns failure when fetch throws', async () => {
        mockFetch.mockRejectedValue(new Error('Connection refused'));

        const result = await provider.sendOTP('+254700000000', '123456');
        expect(result.success).toBe(false);
        expect(result.error).toContain('Connection refused');
      });
    });

    describe('verifyOTP', () => {
      it('always returns success (server-side verification)', async () => {
        const result = await provider.verifyOTP('+254700000000', '123456');
        expect(result.success).toBe(true);
      });
    });

    describe('getStatus', () => {
      it('returns delivered status', async () => {
        const result = await provider.getStatus('msg-1');
        expect(result.status).toBe('delivered');
      });
    });
  });

  // ============================================================================
  // InfobipOTPProvider
  // ============================================================================

  describe('InfobipOTPProvider', () => {
    const provider = new InfobipOTPProvider('test-api-key');

    describe('sendOTP', () => {
      it('returns success when message groupId is 1', async () => {
        mockFetch.mockResolvedValue({
          ok: true,
          json: async () => ({
            messages: [{ status: { groupId: 1, name: 'PENDING' } }],
          }),
        });

        const result = await provider.sendOTP('+254700000000', '654321');
        expect(result.success).toBe(true);
        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.infobip.com/sms/2/text/advanced',
          expect.objectContaining({ method: 'POST' })
        );
      });

      it('returns failure when groupId is not 1', async () => {
        mockFetch.mockResolvedValue({
          ok: true,
          json: async () => ({
            messages: [{ status: { groupId: 5, name: 'REJECTED' } }],
          }),
        });

        const result = await provider.sendOTP('+254700000000', '654321');
        expect(result.success).toBe(false);
        expect(result.error).toBe('Failed to send OTP');
      });

      it('returns failure when no messages returned', async () => {
        mockFetch.mockResolvedValue({
          ok: true,
          json: async () => ({ messages: [] }),
        });

        const result = await provider.sendOTP('+254700000000', '654321');
        expect(result.success).toBe(false);
      });

      it('returns failure when API returns non-ok', async () => {
        mockFetch.mockResolvedValue({
          ok: false,
          statusText: 'Unauthorized',
        });

        const result = await provider.sendOTP('+254700000000', '654321');
        expect(result.success).toBe(false);
        expect(result.error).toContain('Infobip API Error');
      });

      it('handles fetch error', async () => {
        mockFetch.mockRejectedValue(new Error('Timeout'));
        const result = await provider.sendOTP('+254700000000', '654321');
        expect(result.success).toBe(false);
        expect(result.error).toContain('Timeout');
      });
    });

    describe('verifyOTP', () => {
      it('always returns success', async () => {
        const result = await provider.verifyOTP('+254700000000', '654321');
        expect(result.success).toBe(true);
      });
    });
  });

  // ============================================================================
  // OTPManager
  // ============================================================================

  describe('OTPManager', () => {
    it('uses primary provider when it succeeds', async () => {
      const primaryProvider = {
        sendOTP: vi.fn().mockResolvedValue({ success: true }),
        verifyOTP: vi.fn().mockResolvedValue({ success: true }),
        getStatus: vi.fn(),
      };
      const fallbackProvider = {
        sendOTP: vi.fn().mockResolvedValue({ success: true }),
        verifyOTP: vi.fn().mockResolvedValue({ success: true }),
        getStatus: vi.fn(),
      };
      const manager = new OTPManager(primaryProvider, fallbackProvider);

      const result = await manager.sendOTP('+254700000000', '111111');
      expect(result.success).toBe(true);
      expect(result.provider).toBe('primary');
      expect(primaryProvider.sendOTP).toHaveBeenCalled();
      expect(fallbackProvider.sendOTP).not.toHaveBeenCalled();
    });

    it('falls back to secondary provider when primary fails', async () => {
      const primaryProvider = {
        sendOTP: vi.fn().mockResolvedValue({ success: false, error: 'Primary down' }),
        verifyOTP: vi.fn().mockResolvedValue({ success: true }),
        getStatus: vi.fn(),
      };
      const fallbackProvider = {
        sendOTP: vi.fn().mockResolvedValue({ success: true }),
        verifyOTP: vi.fn().mockResolvedValue({ success: true }),
        getStatus: vi.fn(),
      };
      const manager = new OTPManager(primaryProvider, fallbackProvider);

      const result = await manager.sendOTP('+254700000000', '222222');
      expect(result.success).toBe(true);
      expect(result.provider).toBe('fallback');
      expect(primaryProvider.sendOTP).toHaveBeenCalled();
      expect(fallbackProvider.sendOTP).toHaveBeenCalled();
    });

    it('returns failure when both providers fail', async () => {
      const primaryProvider = {
        sendOTP: vi.fn().mockResolvedValue({ success: false, error: 'Primary down' }),
        verifyOTP: vi.fn().mockResolvedValue({ success: true }),
        getStatus: vi.fn(),
      };
      const fallbackProvider = {
        sendOTP: vi.fn().mockResolvedValue({ success: false, error: 'Fallback down' }),
        verifyOTP: vi.fn().mockResolvedValue({ success: true }),
        getStatus: vi.fn(),
      };
      const manager = new OTPManager(primaryProvider, fallbackProvider);

      const result = await manager.sendOTP('+254700000000', '333333');
      expect(result.success).toBe(false);
      expect(result.provider).toBe('none');
    });

    it('returns failure when no fallback and primary fails', async () => {
      const primaryProvider = {
        sendOTP: vi.fn().mockResolvedValue({ success: false, error: 'Primary down' }),
        verifyOTP: vi.fn().mockResolvedValue({ success: true }),
        getStatus: vi.fn(),
      };
      const manager = new OTPManager(primaryProvider);

      const result = await manager.sendOTP('+254700000000', '444444');
      expect(result.success).toBe(false);
      expect(result.provider).toBe('none');
    });

    it('delegates verifyOTP to primary provider', async () => {
      const primaryProvider = {
        sendOTP: vi.fn(),
        verifyOTP: vi.fn().mockResolvedValue({ success: true }),
        getStatus: vi.fn(),
      };
      const manager = new OTPManager(primaryProvider);

      const result = await manager.verifyOTP('+254700000000', '123456');
      expect(result.success).toBe(true);
      expect(primaryProvider.verifyOTP).toHaveBeenCalledWith('+254700000000', '123456');
    });
  });
});
