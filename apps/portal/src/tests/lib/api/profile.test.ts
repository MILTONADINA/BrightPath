/**
 * Tests for profile.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

import {
  getMyProfile,
  updateMyProfile,
  updateMyConsents,
  markOnboardingComplete,
  fetchPasswordChangeStatus,
  fetchProfileById,
  fetchMyOrganizationId,
  markPasswordChanged,
  logFrontendError,
} from '@/lib/api/profile';

describe('Profile API Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getMyProfile', () => {
    it('calls GET /users/me/profile', async () => {
      const profile = { id: 'p1', full_name: 'Test User' };
      mockGet.mockResolvedValueOnce({ data: profile });
      const result = await getMyProfile();
      expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
      expect(result).toEqual(profile);
    });
  });

  describe('updateMyProfile', () => {
    it('calls PATCH /users/me/profile', async () => {
      const input = { full_name: 'Updated Name' };
      mockPatch.mockResolvedValueOnce({ data: { id: 'p1', ...input } });
      const result = await updateMyProfile(input);
      expect(mockPatch).toHaveBeenCalledWith('/users/me/profile', input);
      expect(result.full_name).toBe('Updated Name');
    });
  });

  describe('updateMyConsents', () => {
    it('calls PATCH /users/me/consents', async () => {
      const consents = { marketing: true, analytics: false };
      mockPatch.mockResolvedValueOnce({ data: { id: 'p1', consents } });
      const result = await updateMyConsents(consents);
      expect(mockPatch).toHaveBeenCalledWith('/users/me/consents', { consents });
      expect(result.consents).toEqual(consents);
    });
  });

  describe('markOnboardingComplete', () => {
    it('calls POST /users/me/onboarding-complete', async () => {
      mockPost.mockResolvedValueOnce({ data: { id: 'p1', onboarding_complete: true } });
      const result = await markOnboardingComplete();
      expect(mockPost).toHaveBeenCalledWith('/users/me/onboarding-complete');
      expect(result.onboarding_complete).toBe(true);
    });
  });

  describe('fetchPasswordChangeStatus', () => {
    it('returns password change status', async () => {
      mockGet.mockResolvedValueOnce({ data: { must_change_password: true } });
      const result = await fetchPasswordChangeStatus();
      expect(mockGet).toHaveBeenCalledWith('/users/me/password-status');
      expect(result).toEqual({ must_change_password: true });
    });

    it('rejects instead of granting access on a status read error', async () => {
      mockGet.mockRejectedValueOnce(new Error('fail'));
      await expect(fetchPasswordChangeStatus()).rejects.toThrow('fail');
    });
  });

  describe('fetchProfileById', () => {
    it('returns profile', async () => {
      const profile = { id: 'p1', full_name: 'Test' };
      mockGet.mockResolvedValueOnce({ data: profile });
      const result = await fetchProfileById('p1');
      // Routed to the tenant-scoped GET /users/:id (UsersAdminController.findOne),
      // NOT the legacy /users/profiles/:id which was never routed and always 404'd.
      expect(mockGet).toHaveBeenCalledWith('/users/p1');
      expect(result).toEqual(profile);
    });

    it('returns null on error', async () => {
      mockGet.mockRejectedValueOnce(new Error('Not found'));
      const result = await fetchProfileById('p1');
      expect(result).toBeNull();
    });
  });

  describe('fetchMyOrganizationId', () => {
    it('returns organization ID', async () => {
      mockGet.mockResolvedValueOnce({ data: { organizationId: 'org1' } });
      const result = await fetchMyOrganizationId();
      expect(mockGet).toHaveBeenCalledWith('/users/me/organization');
      expect(result).toBe('org1');
    });

    it('returns null on error', async () => {
      mockGet.mockRejectedValueOnce(new Error('fail'));
      const result = await fetchMyOrganizationId();
      expect(result).toBeNull();
    });
  });

  describe('markPasswordChanged', () => {
    it('sends the mandatory replacement password to the canonical endpoint', async () => {
      mockPost.mockResolvedValueOnce({});
      await markPasswordChanged('StrongPass1!');
      expect(mockPost).toHaveBeenCalledWith('/users/me/password-changed', {
        newPassword: 'StrongPass1!',
      });
    });
  });

  describe('logFrontendError', () => {
    it('calls POST /logs/errors', async () => {
      mockPost.mockResolvedValueOnce({});
      await logFrontendError({ message: 'Test error', stack: 'at test.ts:1' });
      expect(mockPost).toHaveBeenCalledWith('/logs/errors', {
        message: 'Test error',
        stack: 'at test.ts:1',
        context: undefined,
      });
    });

    it('silently fails on error', async () => {
      mockPost.mockRejectedValueOnce(new Error('Network'));
      await expect(logFrontendError({ message: 'Test' })).resolves.toBeUndefined();
      expect(mockPost).toHaveBeenCalledWith('/logs/errors', { message: 'Test', stack: undefined, context: undefined });
    });
  });
});
