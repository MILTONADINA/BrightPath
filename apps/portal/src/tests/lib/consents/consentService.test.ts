import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { InternalAxiosRequestConfig } from 'axios';

const { mockGet, mockPost } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockPost: vi.fn(),
}));

vi.mock('@/lib/api/backendApi', async () => {
  const { createAuthenticatedApiClient } = await import('@brightpath/shared/api');
  return { backendApi: createAuthenticatedApiClient({
    baseURL: '/api/v1',
    timeout: 30_000,
    cookieSession: {
      getCsrfToken: async () => 'csrf-1',
      refreshSession: async () => false,
    },
  }) };
});

import { backendApi } from '@/lib/api/backendApi';
import { ConsentService, consentService } from '@/lib/consents/consentService';

describe('ConsentService', () => {
  let service: ConsentService;
  let received: InternalAxiosRequestConfig[];

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ConsentService();
    received = [];
    // Stub only the transport boundary, not the generated operation or BFF client.
    backendApi.defaults.adapter = async (config) => {
      received.push(config);
      const response = config.method === 'post'
        ? await mockPost(config.url, JSON.parse(config.data))
        : await mockGet(config.url, { params: config.params });
      return { ...response, config, status: 200, statusText: 'OK', headers: {} };
    };
  });

  // ------------------------------------------------------------------ hasConsent
  describe('hasConsent', () => {
    it('returns true when backend responds with opted_in: true', async () => {
      mockGet.mockResolvedValueOnce({ data: { opted_in: true } });
      const result = await service.hasConsent('user-1', 'email');
      expect(result).toBe(true);
    });

    it('returns false when backend responds with opted_in: false', async () => {
      mockGet.mockResolvedValueOnce({ data: { opted_in: false } });
      const result = await service.hasConsent('user-1', 'sms');
      expect(result).toBe(false);
    });

    it('surfaces a backend outage instead of fabricating an opt-out', async () => {
      mockGet.mockRejectedValueOnce(new Error('Network error'));
      await expect(service.hasConsent('user-1', 'whatsapp')).rejects.toThrow(
        'Network error',
      );
    });

    it('sends the channel as the consent type param (user derived from JWT)', async () => {
      mockGet.mockResolvedValueOnce({ data: { opted_in: true } });
      await service.hasConsent('user-42', 'in_app');
      // Backend GET /consents/check reads @Query('type') + JWT user; the old
      // { userId, channel } params were both ignored → always false.
      expect(mockGet).toHaveBeenCalledWith('/consents/check', {
        params: { type: 'in_app' },
      });
    });
  });

  // ------------------------------------------------------------------ checkConsentWithFallback
  describe('checkConsentWithFallback', () => {
    it('returns canSend:true with preferred channel when consented', async () => {
      mockGet.mockResolvedValueOnce({ data: { opted_in: true } });

      const result = await service.checkConsentWithFallback('u1', 'email', 'tenant-1');
      expect(result.canSend).toBe(true);
      expect(result.channel).toBe('email');
      expect(result.reason).toBeUndefined();
    });

    it('falls back to next consented channel when preferred is not consented', async () => {
      // email not consented, whatsapp consented
      mockGet
        .mockResolvedValueOnce({ data: { opted_in: false } }) // email
        .mockResolvedValueOnce({ data: { opted_in: true } }); // whatsapp (first in fallback list)

      const result = await service.checkConsentWithFallback('u1', 'email', 'tenant-1');
      expect(result.canSend).toBe(true);
      expect(result.channel).toBe('whatsapp');
      expect(result.reason).toContain('Fallback to whatsapp');
    });

    it('returns canSend:false when no channel is consented', async () => {
      // All channels return false
      mockGet.mockResolvedValue({ data: { opted_in: false } });

      const result = await service.checkConsentWithFallback('u1', 'sms', 'tenant-1');
      expect(result.canSend).toBe(false);
      expect(result.channel).toBe('sms');
      expect(result.reason).toContain('not consented');
      expect(result.fallbackChannels).toBeDefined();
      expect(result.fallbackChannels!.length).toBeGreaterThan(0);
    });

    it('fallback list does not include the preferred channel', async () => {
      mockGet.mockResolvedValue({ data: { opted_in: false } });

      const result = await service.checkConsentWithFallback('u1', 'whatsapp', 'tenant-1');
      expect(result.fallbackChannels).not.toContain('whatsapp');
    });
  });

  // ------------------------------------------------------------------ grantConsent
  describe('grantConsent', () => {
    // Backend GrantConsentDto whitelists ONLY { type }; user_id and
    // tenant_id are derived server-side from the JWT. The channel is the consent
    // `type`. The old { user_id, tenant_id, channel, opted_in, source } payload
    // tripped forbidNonWhitelisted → 400.
    it('posts to /consents mapping channel to the DTO `type`', async () => {
      mockPost.mockResolvedValueOnce({ data: null });

      await service.grantConsent('u1', 'tenant-1', 'email');

      expect(mockPost).toHaveBeenCalledWith('/consents', { type: 'email' });
    });

    it('does not forward non-whitelisted keys (user_id/tenant_id/opted_in/source)', async () => {
      mockPost.mockResolvedValueOnce({ data: null });

      await service.grantConsent('u1', 'tenant-1', 'sms', 'onboarding');

      const payload = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(payload).toEqual({ type: 'sms' });
      expect(payload.user_id).toBeUndefined();
      expect(payload.tenant_id).toBeUndefined();
      expect(payload.opted_in).toBeUndefined();
      expect(payload.source).toBeUndefined();
    });
  });

  // ------------------------------------------------------------------ revokeConsent
  describe('revokeConsent', () => {
    // Backend RevokeConsentDto whitelists ONLY { type }; user_id is derived from
    // the JWT. The channel is the consent `type`. The old { user_id, channel,
    // opted_out_at } payload tripped forbidNonWhitelisted → 400.
    it('posts to /consents/revoke mapping channel to the DTO `type`', async () => {
      mockPost.mockResolvedValueOnce({ data: null });

      await service.revokeConsent('u2', 'sms');

      expect(mockPost).toHaveBeenCalledWith('/consents/revoke', { type: 'sms' });
    });

    it('does not forward non-whitelisted keys (user_id/opted_out_at)', async () => {
      mockPost.mockResolvedValueOnce({ data: null });

      await service.revokeConsent('u2', 'email');

      const payload = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(payload).toEqual({ type: 'email' });
      expect(payload.user_id).toBeUndefined();
      expect(payload.opted_out_at).toBeUndefined();
    });
  });

  // ------------------------------------------------------------------ bulkCheckConsent
  describe('bulkCheckConsent', () => {
    it('returns a Map with consent status for each user', async () => {
      mockPost.mockResolvedValueOnce({
        data: [
          { user_id: 'u1', opted_in: true },
          { user_id: 'u2', opted_in: false },
        ],
      });

      const result = await service.bulkCheckConsent(['u1', 'u2'], 'email');

      expect(result.get('u1')).toBe(true);
      expect(result.get('u2')).toBe(false);
    });

    it('refuses an incomplete answer instead of defaulting missing users to false', async () => {
      mockPost.mockResolvedValueOnce({
        data: [{ user_id: 'u1', opted_in: true }],
      });

      await expect(service.bulkCheckConsent(['u1', 'u3'], 'email')).rejects.toThrow('Consent status is not available.');
    });

    it('posts to the generated batch-check operation with userIds and the channel as type', async () => {
      mockPost.mockResolvedValueOnce({ data: [
        { user_id: 'u1', opted_in: false },
        { user_id: 'u2', opted_in: true },
      ] });

      await service.bulkCheckConsent(['u1', 'u2'], 'sms');

      expect(mockPost).toHaveBeenCalledWith(
        '/consents/batch-check',
        { userIds: ['u1', 'u2'], type: 'sms' }
      );
      expect(received).toHaveLength(1);
      expect(received[0].baseURL).toBe('/api/v1');
      expect(received[0].method).toBe('post');
      expect(received[0].withCredentials).toBe(true);
      expect(received[0].headers.get('x-bp-csrf')).toBe('csrf-1');
      expect(received[0].headers.has('Authorization')).toBe(false);
    });

    it('refuses an empty response for a nonempty selection instead of inventing opt-outs', async () => {
      mockPost.mockResolvedValueOnce({ data: [] });

      await expect(service.bulkCheckConsent(['u5', 'u6'], 'whatsapp')).rejects.toThrow('Consent status is not available.');
      expect(mockPost).toHaveBeenCalledTimes(1);
    });
  });
});

// ------------------------------------------------------------------ singleton
describe('consentService singleton', () => {
  it('is an instance of ConsentService', () => {
    expect(consentService).toBeInstanceOf(ConsentService);
  });
});
