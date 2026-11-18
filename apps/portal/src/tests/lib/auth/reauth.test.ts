/**
 * Tests for reauth.ts
 *
 * Mocks supabase auth, backendApi, and usernameAuth to test each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const web = vi.hoisted(() => ({
  currentWebSessionPrincipal: vi.fn(() => null as null | Record<string, unknown>),
  webSessionStatus: vi.fn(),
  webSessionLogin: vi.fn(),
  webSessionLogout: vi.fn(),
}));

vi.mock('@/lib/api/auth/web-session', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/auth/web-session')>(
    '@/lib/api/auth/web-session',
  );
  return { ...actual, ...web };
});

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
      signInWithPassword: vi.fn(),
    },
  },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('@/lib/auth/usernameAuth', () => ({
  isReauthRequired: vi.fn(),
  updateLastReauth: vi.fn(),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

import { supabase } from '@/lib/auth/supabase-client';
import { rememberSignInEmail } from '@/contexts/web-session-user';
import { backendApi } from '@/lib/api/backendApi';
import { isReauthRequired, updateLastReauth } from '@/lib/auth/usernameAuth';
import {
  checkReauthRequired,
  performReauth,
  logSensitiveAction,
  isSensitiveEntity,
  SENSITIVE_ENTITIES,
} from '@/lib/auth/reauth';

const mockAuthGetUser = vi.mocked(supabase.auth.getUser);
const mockSignIn = vi.mocked(supabase.auth.signInWithPassword);

const principal = {
  userId: 'user-1',
  tenantId: 't1',
  role: 'teacher',
  mustChangePassword: false,
  assurance: 'aal1' as const,
  mfaRequired: false,
};
const mockPost = vi.mocked(backendApi.post);
const mockIsReauthRequired = vi.mocked(isReauthRequired);
const mockUpdateLastReauth = vi.mocked(updateLastReauth);

describe('Reauth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rememberSignInEmail(undefined);
    web.currentWebSessionPrincipal.mockReturnValue(null);
    web.webSessionStatus.mockResolvedValue(null);
  });

  // ============================================================================
  // checkReauthRequired
  // ============================================================================

  describe('checkReauthRequired', () => {
    it('returns true when reauth is required', async () => {
      mockIsReauthRequired.mockResolvedValue(true);
      mockPost.mockResolvedValue({ data: {} });

      const result = await checkReauthRequired('user-1', 'view', 'student_biodata');
      expect(mockIsReauthRequired).toHaveBeenCalledWith('user-1');
      expect(result).toBe(true);
    });

    it('returns false when reauth is not required', async () => {
      mockIsReauthRequired.mockResolvedValue(false);

      const result = await checkReauthRequired('user-1', 'view', 'grades');
      expect(result).toBe(false);
    });

    it('returns true (fail-safe) when isReauthRequired throws', async () => {
      mockIsReauthRequired.mockRejectedValue(new Error('DB error'));

      const result = await checkReauthRequired('user-1', 'view', 'grades');
      expect(result).toBe(true);
    });
  });

  // ============================================================================
  // performReauth
  // ============================================================================

  describe('performReauth', () => {
    it('returns success when the BFF login keeps the same principal', async () => {
      web.currentWebSessionPrincipal.mockReturnValue(principal);
      rememberSignInEmail('alice@example.com');
      web.webSessionLogin.mockResolvedValue({ ...principal });
      mockUpdateLastReauth.mockResolvedValue(undefined);

      const result = await performReauth('correct-password');
      expect(web.webSessionLogin).toHaveBeenCalledWith('alice@example.com', 'correct-password');
      expect(mockSignIn).not.toHaveBeenCalled();
      expect(mockAuthGetUser).not.toHaveBeenCalled();
      expect(result.success).toBe(true);
      expect(result.required).toBe(false);
      expect(mockUpdateLastReauth).toHaveBeenCalledWith('user-1');
      const sent = JSON.stringify(web.webSessionLogin.mock.calls);
      expect(sent).not.toContain('Authorization');
      expect(sent).not.toContain('access_token');
    });

    it('returns failure when not authenticated', async () => {
      const result = await performReauth('password');
      expect(result.required).toBe(true);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
      expect(web.webSessionLogin).not.toHaveBeenCalled();
      expect(mockAuthGetUser).not.toHaveBeenCalled();
    });

    it('returns failure when user has no email', async () => {
      web.currentWebSessionPrincipal.mockReturnValue(principal);
      const result = await performReauth('password');
      expect(result.success).toBe(false);
      expect(result.error).toBe('User email not found');
      expect(web.webSessionLogin).not.toHaveBeenCalled();
      expect(mockSignIn).not.toHaveBeenCalled();
    });

    it('returns failure when password is wrong', async () => {
      web.currentWebSessionPrincipal.mockReturnValue(principal);
      rememberSignInEmail('alice@example.com');
      web.webSessionLogin.mockRejectedValue(new Error('Invalid credentials'));

      const result = await performReauth('wrong-password');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid password');
      expect(mockSignIn).not.toHaveBeenCalled();
    });

    it('returns failure when the session read throws', async () => {
      web.currentWebSessionPrincipal.mockReturnValue(null);
      web.webSessionStatus.mockRejectedValue(new Error('Auth service unavailable'));

      const result = await performReauth('password');
      expect(result.success).toBe(false);
      expect(result.required).toBe(true);
      expect(result.error).toBe('Re-authentication failed');
      expect(mockAuthGetUser).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // logSensitiveAction
  // ============================================================================

  describe('logSensitiveAction', () => {
    it('posts to security log endpoint', async () => {
      mockPost.mockResolvedValue({ data: {} });

      await logSensitiveAction('view', 'student_biodata', 'stu-1');
      expect(mockPost).toHaveBeenCalledWith('/security/sensitive-action-log', expect.objectContaining({
        action_type: 'view',
        entity_type: 'student_biodata',
        entity_id: 'stu-1',
      }));
      const body = mockPost.mock.calls[0][1];
      expect(body).not.toHaveProperty('reauth_completed');
      expect(body).not.toHaveProperty('reauth_method');
      expect(body).not.toHaveProperty('user_id');
    });

    it('handles null entityId', async () => {
      mockPost.mockResolvedValue({ data: {} });

      await logSensitiveAction('modify', 'grades_unpublished', null);
      expect(mockPost).toHaveBeenCalledWith('/security/sensitive-action-log', expect.objectContaining({
        entity_id: null,
      }));
    });

    it('handles API errors gracefully (no throw)', async () => {
      mockPost.mockRejectedValue(new Error('Network error'));
      await expect(logSensitiveAction('view', 'staff_salary', null)).resolves.toBeUndefined();
    });
  });

  // ============================================================================
  // isSensitiveEntity
  // ============================================================================

  describe('isSensitiveEntity', () => {
    it('returns true for all defined sensitive entities', () => {
      expect(isSensitiveEntity('student_biodata')).toBe(true);
      expect(isSensitiveEntity('medical_notes')).toBe(true);
      expect(isSensitiveEntity('financial_balance')).toBe(true);
      expect(isSensitiveEntity('staff_salary')).toBe(true);
      expect(isSensitiveEntity('grades_unpublished')).toBe(true);
      expect(isSensitiveEntity('guardian_contacts')).toBe(true);
      expect(isSensitiveEntity('role_change')).toBe(true);
      expect(isSensitiveEntity('grade_override')).toBe(true);
      expect(isSensitiveEntity('fee_waiver')).toBe(true);
      expect(isSensitiveEntity('attendance_edit')).toBe(true);
    });

    it('returns false for non-sensitive entity types', () => {
      expect(isSensitiveEntity('timetable')).toBe(false);
      expect(isSensitiveEntity('announcements')).toBe(false);
      expect(isSensitiveEntity('calendar')).toBe(false);
      expect(isSensitiveEntity('')).toBe(false);
    });
  });

  // ============================================================================
  // SENSITIVE_ENTITIES constant
  // ============================================================================

  describe('SENSITIVE_ENTITIES', () => {
    it('contains expected keys', () => {
      expect(SENSITIVE_ENTITIES.STUDENT_BIODATA).toBe('student_biodata');
      expect(SENSITIVE_ENTITIES.MEDICAL_NOTES).toBe('medical_notes');
      expect(SENSITIVE_ENTITIES.STAFF_SALARY).toBe('staff_salary');
      expect(SENSITIVE_ENTITIES.ROLE_CHANGE).toBe('role_change');
      expect(SENSITIVE_ENTITIES.ATTENDANCE_EDIT).toBe('attendance_edit');
    });
  });
});
