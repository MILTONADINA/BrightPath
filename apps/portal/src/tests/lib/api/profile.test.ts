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
  fetchProfilesByIds,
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

    it('returns false on error', async () => {
      mockGet.mockRejectedValueOnce(new Error('fail'));
      const result = await fetchPasswordChangeStatus();
      expect(result).toEqual({ must_change_password: false });
    });
  });

  describe('fetchProfilesByIds', () => {
    it('returns empty array for empty ids', async () => {
      const result = await fetchProfilesByIds([]);
      expect(result).toEqual([]);
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('calls POST /users/profiles/by-ids', async () => {
      const profiles = [{ id: 'p1', full_name: 'User 1' }];
      mockPost.mockResolvedValueOnce({ data: profiles });
      const result = await fetchProfilesByIds(['p1']);
      expect(mockPost).toHaveBeenCalledWith('/users/profiles/by-ids', { ids: ['p1'] });
      expect(result).toEqual(profiles);
    });
  });

  describe('fetchProfileById', () => {
    it('returns profile', async () => {
      const profile = { id: 'p1', full_name: 'Test' };
      mockGet.mockResolvedValueOnce({ data: profile });
      const result = await fetchProfileById('p1');
      expect(mockGet).toHaveBeenCalledWith('/users/profiles/p1');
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
    it('calls POST /users/me/password-changed', async () => {
      mockPost.mockResolvedValueOnce({});
      await markPasswordChanged();
      expect(mockPost).toHaveBeenCalledWith('/users/me/password-changed');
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
      // Should not throw
      await logFrontendError({ message: 'Test' });
    });
  });
});
