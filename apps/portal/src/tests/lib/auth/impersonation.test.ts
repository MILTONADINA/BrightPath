/**
 * Tests for impersonation.ts (FR-016, O-05-2).
 *
 * Support impersonation is absent in release 1: the module makes no backend or
 * provider call, keeps no impersonation token, and purges stale state a
 * previous build may have left in sessionStorage.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
    },
  },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { supabase } from '@/lib/auth/supabase-client';
import { backendApi } from '@/lib/api/backendApi';
import { AUTH_OPERATION_DISABLED } from '@/lib/auth/authService';
import {
  IMPERSONATION_AVAILABLE,
  purgeImpersonationState,
  startImpersonation,
  endImpersonation,
  isImpersonating,
  getImpersonationSessionId,
  logImpersonationAction,
} from '@/lib/auth/impersonation';

const mockAuthGetUser = vi.mocked(supabase.auth.getUser);
const mockBackend = vi.mocked(backendApi);

// Mock sessionStorage
const sessionStorageStore: Record<string, string> = {};
const mockSessionStorage = {
  getItem: vi.fn((key: string): string | null => sessionStorageStore[key] ?? null),
  setItem: vi.fn((key: string, value: string) => { sessionStorageStore[key] = value; }),
  removeItem: vi.fn((key: string) => { delete sessionStorageStore[key]; }),
};

Object.defineProperty(window, 'sessionStorage', {
  value: mockSessionStorage,
  writable: true,
});

const STALE_KEYS = [
  'impersonation_token',
  'impersonation_session_id',
  'original_user_id',
  'impersonation_target_name',
];

function seedStaleState() {
  sessionStorageStore['impersonation_token'] = 'token-1';
  sessionStorageStore['impersonation_session_id'] = 'session-1';
  sessionStorageStore['original_user_id'] = 'admin-1';
  sessionStorageStore['impersonation_target_name'] = 'Target User';
}

function expectNoBackendOrProviderCalls() {
  expect(mockAuthGetUser).not.toHaveBeenCalled();
  expect(mockBackend.get).not.toHaveBeenCalled();
  expect(mockBackend.post).not.toHaveBeenCalled();
  expect(mockBackend.patch).not.toHaveBeenCalled();
  expect(mockBackend.delete).not.toHaveBeenCalled();
}

describe('Impersonation (absent in release 1)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.keys(sessionStorageStore).forEach(k => delete sessionStorageStore[k]);
  });

  it('is declared unavailable', () => {
    expect(IMPERSONATION_AVAILABLE).toBe(false);
  });

  // ============================================================================
  // startImpersonation
  // ============================================================================

  describe('startImpersonation', () => {
    it('throws the generic disabled error and starts no session', async () => {
      await expect(startImpersonation('user-target', 'Support request')).rejects.toThrow(
        AUTH_OPERATION_DISABLED,
      );
      expectNoBackendOrProviderCalls();
      expect(mockSessionStorage.setItem).not.toHaveBeenCalled();
    });

    it('does not send metadata anywhere even when it is provided', async () => {
      await expect(
        startImpersonation('user-target', 'Support request', { ticket: 'T-1' }),
      ).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expectNoBackendOrProviderCalls();
    });
  });

  // ============================================================================
  // endImpersonation
  // ============================================================================

  describe('endImpersonation', () => {
    it('purges stale local state and throws the generic disabled error', async () => {
      seedStaleState();
      await expect(endImpersonation('session-1')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      for (const key of STALE_KEYS) {
        expect(sessionStorageStore[key]).toBeUndefined();
      }
      expectNoBackendOrProviderCalls();
    });

    it('fails closed when no local state exists', async () => {
      await expect(endImpersonation('session-1')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expectNoBackendOrProviderCalls();
    });
  });

  // ============================================================================
  // purgeImpersonationState
  // ============================================================================

  describe('purgeImpersonationState', () => {
    it('removes every stale impersonation key', () => {
      seedStaleState();
      purgeImpersonationState();
      for (const key of STALE_KEYS) {
        expect(mockSessionStorage.removeItem).toHaveBeenCalledWith(key);
        expect(sessionStorageStore[key]).toBeUndefined();
      }
    });

    it('never throws when storage is unavailable', () => {
      mockSessionStorage.removeItem.mockImplementationOnce(() => {
        throw new Error('storage disabled');
      });
      expect(() => purgeImpersonationState()).not.toThrow();
    });
  });

  // ============================================================================
  // isImpersonating / getImpersonationSessionId
  // ============================================================================

  describe('isImpersonating', () => {
    it('returns false even when a stale token exists in storage', () => {
      seedStaleState();
      expect(isImpersonating()).toBe(false);
    });

    it('returns false when no token in storage', () => {
      expect(isImpersonating()).toBe(false);
    });
  });

  describe('getImpersonationSessionId', () => {
    it('returns null even when a stale session id exists in storage', () => {
      seedStaleState();
      expect(getImpersonationSessionId()).toBeNull();
    });

    it('returns null when not impersonating', () => {
      expect(getImpersonationSessionId()).toBeNull();
    });
  });

  // ============================================================================
  // logImpersonationAction
  // ============================================================================

  describe('logImpersonationAction', () => {
    it('records nothing because no impersonation session can exist', async () => {
      seedStaleState();
      await expect(
        logImpersonationAction('view', 'students', 'student-1', { field: 'name' }),
      ).resolves.toBeUndefined();
      expectNoBackendOrProviderCalls();
    });

    it('records nothing when only an action is supplied', async () => {
      await expect(logImpersonationAction('view', 'students')).resolves.toBeUndefined();
      expectNoBackendOrProviderCalls();
    });
  });
});
