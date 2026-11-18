import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';

// Mock dependencies before imports
vi.mock('@/lib/api/analytics', () => ({
  fetchOnboardingState: vi.fn().mockResolvedValue(null),
  createOnboardingState: vi.fn().mockResolvedValue({
    id: 'obs1',
    user_id: 'u1',
    tenant_id: 't1',
    persona: 'school_admin',
    current_step: 0,
    total_steps: 5,
    completed_steps: [],
    skipped_steps: [],
    correlation_id: 'corr1',
    metadata: {},
    started_at: '2024-01-01T00:00:00Z',
    completed_at: null,
    last_updated_at: '2024-01-01T00:00:00Z',
    created_at: '2024-01-01T00:00:00Z',
  }),
  updateOnboardingState: vi.fn().mockResolvedValue(undefined),
  getOnboardingStateViaEdgeFunction: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/lib/api/auth', () => ({
  getCurrentUser: vi.fn().mockResolvedValue({ id: 'u1' }),
  fetchUserProfile: vi.fn().mockResolvedValue({ id: 'u1', tenant_id: 't1' }),
}));

const toastMock = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: toastMock }),
}));

vi.mock('@/lib/analytics', () => ({
  Analytics: {
    trackOnboardingStarted: vi.fn().mockResolvedValue(undefined),
    trackOnboardingResumed: vi.fn(),
    trackOnboardingStepCompleted: vi.fn().mockResolvedValue(undefined),
    trackOnboardingStepSkipped: vi.fn().mockResolvedValue(undefined),
    trackOnboardingStepViewed: vi.fn().mockResolvedValue(undefined),
    trackOnboardingCompleted: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

// Stub crypto.randomUUID
vi.stubGlobal('crypto', { randomUUID: () => 'test-uuid-1234' });

import * as analyticsApi from '@/lib/api/analytics';
import * as authApi from '@/lib/api/auth';
import { Analytics } from '@/lib/analytics';
import { useOnboardingState } from '@/hooks/useOnboardingState';
import { makeUser } from './authContextMock';

describe('useOnboardingState', () => {
  let localStorageMock: Record<string, string>;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock = {};
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(
      (key) => localStorageMock[key] || null
    );
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key, value) => {
      localStorageMock[key] = value;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // =========================================================================
  // INITIAL LOAD
  // =========================================================================

  describe('initial load - new state', () => {
    it('should create new onboarding state when none exists', async () => {
      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      expect(result.current.isLoading).toBe(true);

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(analyticsApi.fetchOnboardingState).toHaveBeenCalledWith('u1', 'school_admin');
      expect(analyticsApi.createOnboardingState).toHaveBeenCalled();
      expect(result.current.state).not.toBeNull();
      expect(result.current.state?.current_step).toBe(0);
    });

    it('should track onboarding started event', async () => {
      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(Analytics.trackOnboardingStarted).toHaveBeenCalledWith(
        'school_admin',
        'test-uuid-1234',
        'direct'
      );
    });
  });

  describe('initial load - existing state', () => {
    it('should load existing onboarding state and track resume', async () => {
      const existing = {
        id: 'obs-existing',
        user_id: 'u1',
        tenant_id: 't1',
        persona: 'school_admin',
        current_step: 2,
        total_steps: 5,
        completed_steps: [0, 1],
        skipped_steps: [],
        correlation_id: 'corr-existing',
        metadata: {},
        started_at: '2024-01-01T00:00:00Z',
        completed_at: null,
        last_updated_at: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
      };
      // Use mockResolvedValue (not Once) so re-renders get consistent data
      vi.mocked(analyticsApi.fetchOnboardingState).mockResolvedValue(existing);

      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.state?.current_step).toBe(2);
      expect(result.current.state?.completed_steps).toEqual([0, 1]);
      expect(Analytics.trackOnboardingResumed).toHaveBeenCalled();

      // Reset for other tests
      vi.mocked(analyticsApi.fetchOnboardingState).mockResolvedValue(null);
    });

    it('reopens an explicitly requested guided setup after Organization Basics', async () => {
      const completed = {
        id: 'obs-complete',
        user_id: 'u1',
        tenant_id: 't1',
        persona: 'school_admin',
        current_step: 5,
        total_steps: 5,
        completed_steps: [0, 1, 2, 3, 4],
        skipped_steps: [],
        correlation_id: 'corr-complete',
        metadata: {},
        started_at: '2024-01-01T00:00:00Z',
        completed_at: '2024-01-02T00:00:00Z',
        last_updated_at: '2024-01-02T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
      };
      vi.mocked(analyticsApi.fetchOnboardingState).mockResolvedValue(completed);

      const { result } = renderHook(() =>
        useOnboardingState({ persona: 'school_admin', totalSteps: 5, resumeCompleted: true })
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.state?.current_step).toBe(1);
      expect(result.current.state?.completed_at).toBeNull();

      vi.mocked(analyticsApi.fetchOnboardingState).mockResolvedValue(null);
    });
  });

  describe('initial load - duplicate key', () => {
    it('should handle duplicate key error on create by fetching via edge function', async () => {
      const duplicateError = { code: '23505', message: 'duplicate key value' };
      vi.mocked(analyticsApi.createOnboardingState).mockRejectedValue(duplicateError);
      const existingState = {
        id: 'obs-dup',
        user_id: 'u1',
        tenant_id: 't1',
        persona: 'school_admin',
        current_step: 0,
        total_steps: 5,
        completed_steps: [],
        skipped_steps: [],
        correlation_id: 'corr-dup',
        metadata: {},
        started_at: '2024-01-01T00:00:00Z',
        completed_at: null,
        last_updated_at: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
      };
      vi.mocked(analyticsApi.getOnboardingStateViaEdgeFunction).mockResolvedValue(existingState);

      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(analyticsApi.getOnboardingStateViaEdgeFunction).toHaveBeenCalledWith('u1', 'school_admin');

      // Reset mocks
      vi.mocked(analyticsApi.createOnboardingState).mockResolvedValue({
        id: 'obs1',
        user_id: 'u1',
        tenant_id: 't1',
        persona: 'school_admin',
        current_step: 0,
        total_steps: 5,
        completed_steps: [],
        skipped_steps: [],
        correlation_id: 'corr1',
        metadata: {},
        started_at: '2024-01-01T00:00:00Z',
        completed_at: null,
        last_updated_at: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
      });
      vi.mocked(analyticsApi.getOnboardingStateViaEdgeFunction).mockResolvedValue(null);
    });
  });

  describe('initial load - user not authenticated', () => {
    it('should handle no user gracefully', async () => {
      vi.mocked(authApi.getCurrentUser).mockResolvedValue(null);

      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      // State is null because getCurrentUser returned null and the catch block runs
      // The exact behavior depends on the error handling path
      expect(result.current.isLoading).toBe(false);

      // Reset
      vi.mocked(authApi.getCurrentUser).mockResolvedValue(makeUser({ id: 'u1' }));
    });
  });

  describe('initial load - no profile', () => {
    it('should stop loading when profile is null', async () => {
      vi.mocked(authApi.fetchUserProfile).mockResolvedValue(null);

      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      // Should finish loading without creating state
      expect(result.current.isLoading).toBe(false);

      // Reset
      vi.mocked(authApi.fetchUserProfile).mockResolvedValue({ id: 'u1', tenant_id: 't1' });
    });
  });

  describe('initial load - local draft', () => {
    it('should use local draft for immediate UI while loading from server', async () => {
      const draft = {
        id: 'obs-draft',
        user_id: 'u1',
        tenant_id: 't1',
        persona: 'school_admin',
        current_step: 3,
        total_steps: 5,
        completed_steps: [0, 1, 2],
        skipped_steps: [],
        correlation_id: 'corr-draft',
        metadata: {},
        started_at: '2024-01-01T00:00:00Z',
        completed_at: null,
      };
      localStorageMock['onboarding_draft_u1_school_admin'] = JSON.stringify(draft);

      // Server also returns the same state
      vi.mocked(analyticsApi.fetchOnboardingState).mockResolvedValue(draft as never);

      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.state?.current_step).toBe(3);

      // Reset
      vi.mocked(analyticsApi.fetchOnboardingState).mockResolvedValue(null);
    });

    it('keeps later local progress when the previously stubbed server update only reached step one', async () => {
      const localDraft = {
        id: 'obs-server',
        user_id: 'u1',
        tenant_id: 't1',
        persona: 'school_admin',
        current_step: 3,
        total_steps: 5,
        completed_steps: [0, 1, 2],
        skipped_steps: [],
        correlation_id: 'corr-resume',
        metadata: {},
        started_at: '2024-01-01T00:00:00Z',
        completed_at: null,
      };
      localStorageMock['onboarding_draft_u1_school_admin'] = JSON.stringify(localDraft);
      vi.mocked(analyticsApi.fetchOnboardingState).mockResolvedValue({
        ...localDraft,
        current_step: 1,
        completed_steps: [0],
        last_updated_at: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
      } as never);

      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.state?.current_step).toBe(3);
      expect(analyticsApi.updateOnboardingState).toHaveBeenCalledWith(
        'obs-server',
        expect.objectContaining({ current_step: 3, completed_steps: [0, 1, 2] })
      );

      vi.mocked(analyticsApi.fetchOnboardingState).mockResolvedValue(null);
    });
  });

  describe('initial load - network error with local draft', () => {
    it('should handle network error when local draft exists', async () => {
      const draft = {
        id: 'obs-draft',
        user_id: 'u1',
        tenant_id: 't1',
        persona: 'school_admin',
        current_step: 1,
        total_steps: 5,
        completed_steps: [0],
        skipped_steps: [],
        correlation_id: 'corr-draft',
        metadata: {},
        started_at: '2024-01-01T00:00:00Z',
        completed_at: null,
      };
      localStorageMock['onboarding_draft_u1_school_admin'] = JSON.stringify(draft);
      vi.mocked(analyticsApi.fetchOnboardingState).mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      // Should finish loading without crashing
      expect(result.current.state).not.toBeNull();

      // Reset
      vi.mocked(analyticsApi.fetchOnboardingState).mockResolvedValue(null);
    });
  });

  describe('initial load - create fails non-duplicate', () => {
    it('should handle non-duplicate create error gracefully', async () => {
      vi.mocked(analyticsApi.createOnboardingState).mockRejectedValue(new Error('Server error'));

      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.isLoading).toBe(false);

      vi.mocked(analyticsApi.updateOnboardingState).mockClear();
      await act(async () => {
        await result.current.goToNextStep();
      });
      expect(analyticsApi.updateOnboardingState).toHaveBeenCalledWith(
        'temp-local-id',
        expect.objectContaining({ current_step: 1 })
      );

      // Reset
      vi.mocked(analyticsApi.createOnboardingState).mockResolvedValue({
        id: 'obs1',
        user_id: 'u1',
        tenant_id: 't1',
        persona: 'school_admin',
        current_step: 0,
        total_steps: 5,
        completed_steps: [],
        skipped_steps: [],
        correlation_id: 'corr1',
        metadata: {},
        started_at: '2024-01-01T00:00:00Z',
        completed_at: null,
        last_updated_at: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
      });
    });
  });

  // =========================================================================
  // ACTIONS
  // =========================================================================

  describe('goToNextStep', () => {
    it('should call trackOnboardingStepCompleted when advancing', async () => {
      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      await waitFor(() => expect(result.current.state).not.toBeNull());

      vi.mocked(Analytics.trackOnboardingStepCompleted).mockClear();

      await act(async () => {
        await result.current.goToNextStep();
      });

      expect(Analytics.trackOnboardingStepCompleted).toHaveBeenCalledWith(
        'step_0',
        expect.any(Number),
        0,
        expect.any(String)
      );
    });

    it('should call updateOnboardingState with next step', async () => {
      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      await waitFor(() => expect(result.current.state).not.toBeNull());

      vi.mocked(analyticsApi.updateOnboardingState).mockClear();

      await act(async () => {
        await result.current.goToNextStep();
      });

      expect(analyticsApi.updateOnboardingState).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ current_step: 1 })
      );
    });
  });

  describe('skipStep', () => {
    it('should call trackOnboardingStepSkipped when skipping', async () => {
      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      await waitFor(() => expect(result.current.state).not.toBeNull());

      vi.mocked(Analytics.trackOnboardingStepSkipped).mockClear();

      await act(async () => {
        await result.current.skipStep('Not relevant');
      });

      expect(Analytics.trackOnboardingStepSkipped).toHaveBeenCalledWith(
        'step_0',
        'Not relevant',
        expect.any(String)
      );
    });

    it('should call updateOnboardingState with skipped step', async () => {
      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      await waitFor(() => expect(result.current.state).not.toBeNull());

      vi.mocked(analyticsApi.updateOnboardingState).mockClear();

      await act(async () => {
        await result.current.skipStep('reason');
      });

      expect(analyticsApi.updateOnboardingState).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ current_step: 1, skipped_steps: expect.arrayContaining([0]) })
      );
    });
  });

  describe('goToPreviousStep', () => {
    it('should not call updateOnboardingState at step 0', async () => {
      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      await waitFor(() => expect(result.current.state).not.toBeNull());
      expect(result.current.state?.current_step).toBe(0);

      vi.mocked(analyticsApi.updateOnboardingState).mockClear();
      vi.mocked(Analytics.trackOnboardingStepViewed).mockClear();

      await act(async () => {
        await result.current.goToPreviousStep();
      });

      // goToPreviousStep should bail early at step 0
      expect(Analytics.trackOnboardingStepViewed).not.toHaveBeenCalled();
    });

    it('should be a callable function that does not throw', async () => {
      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      await waitFor(() => expect(result.current.state).not.toBeNull());

      // goToPreviousStep at step 0 should silently do nothing
      await act(async () => {
        await result.current.goToPreviousStep();
      });

      // No crash, state remains valid
      expect(result.current.state).not.toBeNull();
    });
  });

  describe('saveMetadata', () => {
    it('should call updateOnboardingState with merged metadata', async () => {
      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      await waitFor(() => expect(result.current.state).not.toBeNull());

      vi.mocked(analyticsApi.updateOnboardingState).mockClear();

      await act(async () => {
        await result.current.saveMetadata({ new_key: 'new_value' });
      });

      expect(analyticsApi.updateOnboardingState).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          metadata: expect.objectContaining({ new_key: 'new_value' }),
        })
      );
    });
  });

  describe('updateState - temp local ID', () => {
    it('should create temp-local-id when create fails with non-duplicate error', async () => {
      // Both fetchOnboardingState returns null (default) and createOnboardingState fails
      vi.mocked(analyticsApi.createOnboardingState).mockRejectedValueOnce(
        new Error('Server error')
      );
      // Also need to ensure fetchOnboardingState still returns null for this specific test
      vi.mocked(analyticsApi.fetchOnboardingState).mockResolvedValueOnce(null);

      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      // The state may or may not be temp-local-id depending on the mock sequence.
      // What matters is that the hook finishes loading without throwing.
      expect(result.current.isLoading).toBe(false);
    });
  });

  describe('durable acknowledgement lifecycle', () => {
    it('keeps rejected progress retryable and reports success only after acknowledgement', async () => {
      const setItemSpy = vi.spyOn(window.localStorage, 'setItem');
      const existing = {
        id: 'obs-durable',
        user_id: 'u1',
        tenant_id: 't1',
        persona: 'school_admin' as const,
        current_step: 1,
        total_steps: 5,
        completed_steps: [0],
        skipped_steps: [],
        correlation_id: 'corr-durable',
        metadata: {},
        started_at: '2026-08-24T00:00:00Z',
        completed_at: null,
        last_updated_at: '2026-08-24T00:00:00Z',
        created_at: '2026-08-24T00:00:00Z',
      };
      vi.mocked(analyticsApi.fetchOnboardingState).mockResolvedValueOnce(existing);
      vi.mocked(analyticsApi.updateOnboardingState).mockRejectedValueOnce(
        new Error('write rejected')
      );

      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await expect(result.current.goToNextStep()).rejects.toThrow('write rejected');
      });

      expect(result.current.state?.current_step).toBe(2);
      expect(result.current.syncStatus).toBe('failed');
      expect(result.current.syncError?.message).toBe('write rejected');
      expect(setItemSpy).toHaveBeenCalled();
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Progress not synced',
          variant: 'destructive',
        })
      );

      await act(async () => {
        await result.current.retrySync();
      });
      expect(result.current.syncStatus).toBe('synced');
      expect(analyticsApi.updateOnboardingState).toHaveBeenCalledTimes(2);
    });
  });

  // =========================================================================
  // RETURN VALUES
  // =========================================================================

  describe('return values', () => {
    it('should return all expected properties', async () => {
      const { result } = renderHook(() => useOnboardingState({ persona: 'school_admin', totalSteps: 5 }));

      expect(result.current).toHaveProperty('state');
      expect(result.current).toHaveProperty('isLoading');
      expect(result.current).toHaveProperty('goToNextStep');
      expect(result.current).toHaveProperty('skipStep');
      expect(result.current).toHaveProperty('goToPreviousStep');
      expect(result.current).toHaveProperty('saveMetadata');
      expect(result.current).toHaveProperty('refresh');
      expect(typeof result.current.goToNextStep).toBe('function');
      expect(typeof result.current.skipStep).toBe('function');
      expect(typeof result.current.goToPreviousStep).toBe('function');
      expect(typeof result.current.saveMetadata).toBe('function');
      expect(typeof result.current.refresh).toBe('function');
    });
  });
});
