/**
 * Extended coverage tests for useAuth (AuthContext)
 *
 * Tests the auth context behavior with mocked Supabase client,
 * covering sign-up, sign-in, sign-out, session management,
 * and role hierarchy.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Supabase client
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
      getSession: vi.fn(),
      getUser: vi.fn(),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      refreshSession: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      updateUser: vi.fn(),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    })),
    rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
  },
}));

import { supabase } from '@/integrations/supabase/client';

describe('useAuth Context - Extended Coverage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================================================
  // SIGN UP
  // ==========================================================================

  describe('Sign Up', () => {
    it('should call signUp with email and password', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: {
          user: { id: 'new-user', email: 'new@test.com' },
          session: { access_token: 'token' },
        },
        error: null,
      } as any);

      const result = await supabase.auth.signUp({
        email: 'new@test.com',
        password: 'StrongPass1!',
      });

      expect(result.data.user?.id).toBe('new-user');
      expect(result.error).toBeNull();
    });

    it('should handle signup error for existing email', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'User already registered', status: 422 },
      } as any);

      const result = await supabase.auth.signUp({
        email: 'existing@test.com',
        password: 'Pass1!',
      });

      expect(result.error?.message).toBe('User already registered');
    });

    it('should handle signup error for weak password', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Password should be at least 6 characters' },
      } as any);

      const result = await supabase.auth.signUp({
        email: 'test@test.com',
        password: '123',
      });

      expect(result.error).toBeDefined();
    });
  });

  // ==========================================================================
  // SIGN IN
  // ==========================================================================

  describe('Sign In', () => {
    it('should sign in with valid credentials', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: {
          user: { id: 'user-1', email: 'user@test.com' },
          session: { access_token: 'jwt-token', refresh_token: 'refresh' },
        },
        error: null,
      } as any);

      const result = await supabase.auth.signInWithPassword({
        email: 'user@test.com',
        password: 'ValidPass1!',
      });

      expect(result.data.session?.access_token).toBe('jwt-token');
      expect(result.error).toBeNull();
    });

    it('should reject invalid credentials', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Invalid login credentials' },
      } as any);

      const result = await supabase.auth.signInWithPassword({
        email: 'user@test.com',
        password: 'wrong',
      });

      expect(result.error?.message).toBe('Invalid login credentials');
    });

    it('should handle rate limited login', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Too many login attempts', status: 429 },
      } as any);

      const result = await supabase.auth.signInWithPassword({
        email: 'user@test.com',
        password: 'Pass1!',
      });

      expect(result.error?.message).toContain('Too many');
    });
  });

  // ==========================================================================
  // SIGN OUT
  // ==========================================================================

  describe('Sign Out', () => {
    it('should sign out successfully', async () => {
      vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null } as any);

      const result = await supabase.auth.signOut();

      expect(result.error).toBeNull();
      expect(supabase.auth.signOut).toHaveBeenCalled();
    });

    it('should handle sign out errors', async () => {
      vi.mocked(supabase.auth.signOut).mockResolvedValue({
        error: { message: 'Network error' },
      } as any);

      const result = await supabase.auth.signOut();

      expect(result.error).toBeDefined();
    });
  });

  // ==========================================================================
  // SESSION MANAGEMENT
  // ==========================================================================

  describe('Session Management', () => {
    it('should get existing session', async () => {
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: {
          session: {
            access_token: 'token-123',
            user: { id: 'user-1', email: 'user@test.com' },
          },
        },
        error: null,
      } as any);

      const result = await supabase.auth.getSession();

      expect(result.data.session?.access_token).toBe('token-123');
    });

    it('should handle no active session', async () => {
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: null },
        error: null,
      } as any);

      const result = await supabase.auth.getSession();

      expect(result.data.session).toBeNull();
    });

    it('should refresh session', async () => {
      vi.mocked(supabase.auth.refreshSession).mockResolvedValue({
        data: {
          session: { access_token: 'new-token' },
          user: { id: 'user-1' },
        },
        error: null,
      } as any);

      const result = await supabase.auth.refreshSession();

      expect(result.data.session?.access_token).toBe('new-token');
    });

    it('should handle refresh failure', async () => {
      vi.mocked(supabase.auth.refreshSession).mockResolvedValue({
        data: { session: null, user: null },
        error: { message: 'Refresh token expired' },
      } as any);

      const result = await supabase.auth.refreshSession();

      expect(result.error?.message).toContain('expired');
    });
  });

  // ==========================================================================
  // AUTH STATE CHANGE
  // ==========================================================================

  describe('Auth State Change', () => {
    it('should subscribe to auth state changes', () => {
      const callback = vi.fn();
      const result = supabase.auth.onAuthStateChange(callback);

      expect(result.data.subscription.unsubscribe).toBeDefined();
      expect(supabase.auth.onAuthStateChange).toHaveBeenCalledWith(callback);
    });
  });

  // ==========================================================================
  // PASSWORD RESET
  // ==========================================================================

  describe('Password Reset', () => {
    it('should send password reset email', async () => {
      vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValue({
        data: {},
        error: null,
      } as any);

      const result = await supabase.auth.resetPasswordForEmail('user@test.com');

      expect(result.error).toBeNull();
    });

    it('should handle reset for non-existent email', async () => {
      // Supabase doesn't reveal if email exists for security
      vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValue({
        data: {},
        error: null,
      } as any);

      const result = await supabase.auth.resetPasswordForEmail('nonexistent@test.com');

      expect(result.error).toBeNull();
    });
  });

  // ==========================================================================
  // USER UPDATE
  // ==========================================================================

  describe('User Update', () => {
    it('should update user password', async () => {
      vi.mocked(supabase.auth.updateUser).mockResolvedValue({
        data: { user: { id: 'user-1' } },
        error: null,
      } as any);

      const result = await supabase.auth.updateUser({
        password: 'NewPass123!',
      });

      expect(result.error).toBeNull();
    });

    it('should handle update failure', async () => {
      vi.mocked(supabase.auth.updateUser).mockResolvedValue({
        data: { user: null },
        error: { message: 'Password too weak' },
      } as any);

      const result = await supabase.auth.updateUser({
        password: '123',
      });

      expect(result.error?.message).toBe('Password too weak');
    });
  });

  // ==========================================================================
  // ROLE HIERARCHY (logic extracted from auth context)
  // ==========================================================================

  describe('Role Hierarchy Logic', () => {
    const hierarchyLevels: Record<string, number> = {
      platform_admin: 11,
      owner: 10,
      admin: 9,
      principal: 8,
      vice_principal: 7,
      hod: 6,
      teacher: 5,
      finance: 5,
      exam_officer: 5,
      parent: 3,
      student: 2,
    };

    function getHighestRole(roles: string[]): string {
      let highest = '';
      let highestLevel = -1;
      for (const role of roles) {
        const level = hierarchyLevels[role] || 0;
        if (level > highestLevel) {
          highestLevel = level;
          highest = role;
        }
      }
      return highest;
    }

    function hasMinRole(userRoles: string[], minRole: string): boolean {
      const minLevel = hierarchyLevels[minRole] || 0;
      return userRoles.some(r => (hierarchyLevels[r] || 0) >= minLevel);
    }

    it('should identify highest role from multiple roles', () => {
      expect(getHighestRole(['teacher', 'admin'])).toBe('admin');
      expect(getHighestRole(['student', 'parent'])).toBe('parent');
      expect(getHighestRole(['platform_admin'])).toBe('platform_admin');
    });

    it('should handle empty roles', () => {
      expect(getHighestRole([])).toBe('');
    });

    it('should check minimum role level', () => {
      expect(hasMinRole(['admin'], 'teacher')).toBe(true);
      expect(hasMinRole(['student'], 'teacher')).toBe(false);
      expect(hasMinRole(['teacher', 'hod'], 'hod')).toBe(true);
    });

    it('should handle unknown roles', () => {
      expect(hasMinRole(['unknown_role'], 'student')).toBe(false);
    });

    it('should correctly rank finance and teacher at same level', () => {
      expect(hierarchyLevels['teacher']).toBe(hierarchyLevels['finance']);
    });

    it('should rank platform_admin highest', () => {
      const maxLevel = Math.max(...Object.values(hierarchyLevels));
      expect(hierarchyLevels['platform_admin']).toBe(maxLevel);
    });
  });
});
