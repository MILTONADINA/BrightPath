/**
 * Tests for onboarding API service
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

const mockGetUser = vi.fn();
const mockUpdateUser = vi.fn();
vi.mock('@/lib/auth/authService', () => ({
  getUser: (...args: unknown[]) => mockGetUser(...args),
  updateUser: (...args: unknown[]) => mockUpdateUser(...args),
}));

import {
  getCurrentOnboardingUser,
  updateUserSetupType,
  getMyOnboardingState,
  updateMyOnboardingState,
  advanceOnboardingStep,
  skipOnboardingStep,
  completeOnboarding,
  checkEndUserOnboardingComplete,
  checkOwnerOnboardingComplete,
  checkSchoolAdminOnboardingComplete,
  getOnboardingState,
  getOnboardingStateMetadata,
  updateOnboardingStateMetadata,
  getUserTenantId,
  getTenantCurrency,
} from '@/lib/api/onboarding';

describe('onboarding API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getCurrentOnboardingUser', () => {
    it('delegates to getUser', async () => {
      mockGetUser.mockResolvedValue({ id: 'user1' });
      const result = await getCurrentOnboardingUser();
      expect(result).toEqual({ id: 'user1' });
      expect(mockGetUser).toHaveBeenCalled();
    });
  });

  describe('updateUserSetupType', () => {
    it('calls updateUser with setup_type single', async () => {
      mockUpdateUser.mockResolvedValue({});
      await updateUserSetupType('single');
      expect(mockUpdateUser).toHaveBeenCalledWith({ data: { setup_type: 'single' } });
    });

    it('calls updateUser with setup_type group', async () => {
      mockUpdateUser.mockResolvedValue({});
      await updateUserSetupType('group');
      expect(mockUpdateUser).toHaveBeenCalledWith({ data: { setup_type: 'group' } });
    });
  });

  describe('getMyOnboardingState', () => {
    it('fetches onboarding state from backend', async () => {
      const mockState = { id: 'state1', current_step: 2, completed_at: null };
      mockGet.mockResolvedValue({ data: mockState });
      const result = await getMyOnboardingState();
      expect(result).toEqual(mockState);
      expect(mockGet).toHaveBeenCalledWith('/organization/onboarding-state');
    });

    it('returns null when no state exists', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await getMyOnboardingState();
      expect(result).toBeNull();
    });
  });

  describe('updateMyOnboardingState', () => {
    it('sends PATCH with update input', async () => {
      const updatedState = { id: 'state1', current_step: 3 };
      mockPatch.mockResolvedValue({ data: updatedState });
      const result = await updateMyOnboardingState({ current_step: 3 });
      expect(result).toEqual(updatedState);
      expect(mockPatch).toHaveBeenCalledWith('/organization/onboarding-state', { current_step: 3 });
    });

    it('sends metadata update', async () => {
      mockPatch.mockResolvedValue({ data: { id: 's1', metadata: { key: 'val' } } });
      await updateMyOnboardingState({ metadata: { key: 'val' } });
      expect(mockPatch).toHaveBeenCalledWith('/organization/onboarding-state', { metadata: { key: 'val' } });
    });
  });

  describe('advanceOnboardingStep', () => {
    it('advances to next step with completed step name', async () => {
      const advanced = { id: 's1', current_step: 2 };
      mockPatch.mockResolvedValue({ data: advanced });
      const result = await advanceOnboardingStep(1, 'add-staff');
      expect(result).toEqual(advanced);
      expect(mockPatch).toHaveBeenCalledWith('/organization/onboarding-state', {
        current_step: 2,
        completed_steps: ['add-staff'],
        metadata: undefined,
      });
    });

    it('includes metadata when provided', async () => {
      mockPatch.mockResolvedValue({ data: { id: 's1', current_step: 1 } });
      await advanceOnboardingStep(0, 'org-basics', { school_name: 'Test School' });
      expect(mockPatch).toHaveBeenCalledWith('/organization/onboarding-state', {
        current_step: 1,
        completed_steps: ['org-basics'],
        metadata: { school_name: 'Test School' },
      });
    });
  });

  describe('skipOnboardingStep', () => {
    it('skips step and advances', async () => {
      const skipped = { id: 's1', current_step: 3 };
      mockPatch.mockResolvedValue({ data: skipped });
      const result = await skipOnboardingStep(2, 'optional-config');
      expect(result).toEqual(skipped);
      expect(mockPatch).toHaveBeenCalledWith('/organization/onboarding-state', {
        current_step: 3,
        skipped_steps: ['optional-config'],
      });
    });
  });

  describe('completeOnboarding', () => {
    it('sends POST to complete endpoint', async () => {
      const completed = { id: 's1', completed_at: '2026-01-01' };
      mockPost.mockResolvedValue({ data: completed });
      const result = await completeOnboarding();
      expect(result).toEqual(completed);
      expect(mockPost).toHaveBeenCalledWith('/organization/onboarding-complete');
    });
  });

  describe('legacy functions', () => {
    describe('checkEndUserOnboardingComplete', () => {
      it('returns true when completed_at is not null', async () => {
        mockGet.mockResolvedValue({ data: { completed_at: '2026-01-01' } });
        const result = await checkEndUserOnboardingComplete('user1');
        expect(result).toBe(true);
      });

      it('returns false when completed_at is null', async () => {
        mockGet.mockResolvedValue({ data: { completed_at: null } });
        const result = await checkEndUserOnboardingComplete('user1');
        expect(result).toBe(false);
      });
    });

    describe('checkOwnerOnboardingComplete', () => {
      it('returns true when completed_at is set', async () => {
        mockGet.mockResolvedValue({ data: { completed_at: '2026-01-01' } });
        const result = await checkOwnerOnboardingComplete('user1');
        expect(result).toBe(true);
      });

      it('returns false when completed_at is null', async () => {
        mockGet.mockResolvedValue({ data: { completed_at: null } });
        const result = await checkOwnerOnboardingComplete('user1');
        expect(result).toBe(false);
      });
    });

    describe('checkSchoolAdminOnboardingComplete', () => {
      it('delegates to getMyOnboardingState', async () => {
        mockGet.mockResolvedValue({ data: { completed_at: '2026-01-01' } });
        const result = await checkSchoolAdminOnboardingComplete('user1');
        expect(result).toBe(true);
      });
    });

    describe('getOnboardingState', () => {
      it('returns state from getMyOnboardingState', async () => {
        const state = { id: 's1', current_step: 1 };
        mockGet.mockResolvedValue({ data: state });
        const result = await getOnboardingState('user1', 'school_admin');
        expect(result).toEqual(state);
      });
    });

    describe('getOnboardingStateMetadata', () => {
      it('returns metadata from state', async () => {
        mockGet.mockResolvedValue({ data: { metadata: { foo: 'bar' } } });
        const result = await getOnboardingStateMetadata('user1', 'school_admin');
        expect(result).toEqual({ foo: 'bar' });
      });

      it('returns null when no metadata', async () => {
        mockGet.mockResolvedValue({ data: { metadata: null } });
        const result = await getOnboardingStateMetadata('user1', 'school_admin');
        expect(result).toBeNull();
      });

      it('returns null when state is null', async () => {
        mockGet.mockResolvedValue({ data: null });
        const result = await getOnboardingStateMetadata('user1', 'school_admin');
        expect(result).toBeNull();
      });
    });

    describe('updateOnboardingStateMetadata', () => {
      it('calls updateMyOnboardingState with metadata', async () => {
        mockPatch.mockResolvedValue({ data: {} });
        await updateOnboardingStateMetadata('user1', 'school_admin', { key: 'value' });
        expect(mockPatch).toHaveBeenCalledWith('/organization/onboarding-state', { metadata: { key: 'value' } });
      });
    });
  });

  describe('getUserTenantId', () => {
    it('returns tenant_id from organization endpoint', async () => {
      mockGet.mockResolvedValue({ data: { tenant_id: 'tenant-abc' } });
      const result = await getUserTenantId();
      expect(result).toBe('tenant-abc');
      expect(mockGet).toHaveBeenCalledWith('/organization/current');
    });

    it('returns null when tenant_id is missing', async () => {
      mockGet.mockResolvedValue({ data: { tenant_id: null } });
      const result = await getUserTenantId();
      expect(result).toBeNull();
    });

    it('returns null on error', async () => {
      mockGet.mockRejectedValue(new Error('Network error'));
      const result = await getUserTenantId();
      expect(result).toBeNull();
    });

    it('returns null when data is null', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await getUserTenantId();
      expect(result).toBeNull();
    });
  });

  describe('getTenantCurrency', () => {
    it('returns currency from settings', async () => {
      mockGet.mockResolvedValue({ data: { currency: 'KES' } });
      const result = await getTenantCurrency();
      expect(result).toBe('KES');
      expect(mockGet).toHaveBeenCalledWith('/organization/settings');
    });

    it('rejects when the authoritative currency is missing', async () => {
      mockGet.mockResolvedValue({ data: {} });
      await expect(getTenantCurrency()).rejects.toThrow('currency is unavailable');
    });

    it('propagates a read error instead of inventing USD', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      await expect(getTenantCurrency()).rejects.toThrow('Not found');
    });

    it('rejects when the response body is null', async () => {
      mockGet.mockResolvedValue({ data: null });
      await expect(getTenantCurrency()).rejects.toThrow('currency is unavailable');
    });
  });
});
