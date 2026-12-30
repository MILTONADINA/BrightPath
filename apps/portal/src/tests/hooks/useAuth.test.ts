/**
 * The behaviour useAuth exposes, exercised through the real modules
 * AuthContext delegates to: auth-helpers (sign-up / sign-in), auth-utils
 * (role and permission checks over the shared RBAC contract) and the client
 * rate limiter. Only the network edge (the BFF web-session login) and the
 * audit transport are replaced.
 *
 * This suite previously mocked the Supabase client and asserted on literals
 * it had just written (a role list, a permission table, `6 > 5`, fee
 * arithmetic), so no product change could turn it red.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { TenantSetupData } from '@/contexts/auth-types';

const session = vi.hoisted(() => ({ login: vi.fn() }));
const audit = vi.hoisted(() => ({ logLoginFailure: vi.fn() }));

vi.mock('@/lib/api/auth/web-session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/auth/web-session')>()),
  webSessionLogin: session.login,
}));
vi.mock('@/lib/auth/securityAuditLogger', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/auth/securityAuditLogger')>()),
  logLoginFailure: audit.logLoginFailure,
}));

import { WebSessionError } from '@/lib/api/auth/web-session';
import { GENERIC_LOGIN_FAILURE } from '@/lib/auth/primary-auth-errors';
import {
  LOGIN_UNAVAILABLE,
  SIGNUP_DISABLED_MESSAGE,
  signInUser,
  signUpUser,
} from '@/contexts/auth-helpers';
import {
  checkHasAnyRole,
  checkHasPermission,
  checkHasRole,
  normalizeRoles,
} from '@/contexts/auth-utils';
import { rateLimiter } from '@/lib/rateLimiter';

const TENANT: TenantSetupData = {
  schoolName: 'Example School',
  countryCode: 'KE',
  currency: 'KES',
  schoolType: 'secondary',
};

describe('useAuth Context', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rateLimiter.clearAll();
  });

  describe('Authentication Methods', () => {
    it('refuses self-service sign-up without contacting the BFF', async () => {
      const result = await signUpUser('test@example.com', 'pw', 'Test User', TENANT);

      expect(result.error?.message).toBe(SIGNUP_DISABLED_MESSAGE);
      expect(session.login).not.toHaveBeenCalled();
    });

    it('signs an existing user in through the BFF with the credentials as typed', async () => {
      session.login.mockResolvedValue(undefined);

      const result = await signInUser(' test@example.com', 'pw ');

      expect(result.error).toBeNull();
      expect(session.login).toHaveBeenCalledWith(' test@example.com', 'pw ');
    });

    it('answers a denied sign-in with the one generic message and audits it', async () => {
      session.login.mockRejectedValue(new WebSessionError('denied', 401));

      const result = await signInUser('test@example.com', 'wrong');

      expect(result.error?.message).toBe(GENERIC_LOGIN_FAILURE);
      expect(audit.logLoginFailure).toHaveBeenCalledWith('test@example.com', GENERIC_LOGIN_FAILURE);
    });

    it('reports an unavailable BFF without revealing anything about the account', async () => {
      session.login.mockRejectedValue(new WebSessionError('unavailable', 503));

      const result = await signInUser('test@example.com', 'pw');

      expect(result.error?.message).toBe(LOGIN_UNAVAILABLE);
      expect(audit.logLoginFailure).not.toHaveBeenCalled();
    });

    it('refuses a username sign-in before any lookup', async () => {
      const result = await signInUser('jdoe', 'pw');

      expect(result.error?.message).toMatch(/email address/i);
      expect(session.login).not.toHaveBeenCalled();
    });
  });

  describe('Role Checks', () => {
    it('identifies a held role and rejects one not held', () => {
      const roles = normalizeRoles([{ role: 'teacher' }]);

      expect(checkHasRole(roles, 'teacher')).toBe(true);
      expect(checkHasRole(roles, 'admin')).toBe(false);
    });

    it('checks any of several roles', () => {
      const roles = normalizeRoles([{ role: 'teacher' }, { role: 'hod' }]);

      expect(checkHasAnyRole(roles, ['teacher', 'admin'])).toBe(true);
      expect(checkHasAnyRole(roles, ['admin', 'principal'])).toBe(false);
    });

    it('normalises database role aliases and drops blanks', () => {
      const roles = normalizeRoles([
        { role: ' School_Admin ' },
        { role: 'finance_officer' },
        { role: '' },
        {},
      ]);

      expect(roles).toEqual([{ role: 'admin' }, { role: 'finance' }]);
    });
  });

  describe('Permission Checks', () => {
    it.each(['admin', 'owner', 'platform_admin'])('grants %s every permission', (role) => {
      expect(checkHasPermission(normalizeRoles([{ role }]), 'record_payments')).toBe(true);
    });

    it('grants a role the permissions the shared contract lists for it', () => {
      const teacher = normalizeRoles([{ role: 'teacher' }]);

      expect(checkHasPermission(teacher, 'mark_attendance')).toBe(true);
      expect(checkHasPermission(teacher, 'enter_grades')).toBe(true);
      expect(checkHasPermission(teacher, 'manage_fee_profiles')).toBe(false);
    });

    it('denies a student staff permissions', () => {
      const student = normalizeRoles([{ role: 'student' }]);

      expect(checkHasPermission(student, 'view_own_grades')).toBe(true);
      expect(checkHasPermission(student, 'mark_attendance')).toBe(false);
      expect(checkHasPermission(student, 'manage_students')).toBe(false);
    });

    it('denies everything to a user with no roles', () => {
      expect(checkHasPermission([], 'view_students')).toBe(false);
    });
  });

  describe('Rate Limiting', () => {
    it('allows five login attempts in the window and blocks the sixth', () => {
      const allowed = Array.from({ length: 5 }, () => rateLimiter.check('auth:login'));

      expect(allowed).toEqual([true, true, true, true, true]);
      expect(rateLimiter.check('auth:login')).toBe(false);
      expect(rateLimiter.getRemaining('auth:login')).toBe(0);
    });

    it('reports the remaining attempts within the limit', () => {
      rateLimiter.check('auth:login');
      rateLimiter.check('auth:login');
      rateLimiter.check('auth:login');

      expect(rateLimiter.getRemaining('auth:login')).toBe(2);
    });

    it('reports the time until the 15-minute login window resets', () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(new Date('2026-01-01T08:00:00Z'));
        rateLimiter.check('auth:login');
        vi.setSystemTime(new Date('2026-01-01T08:10:00Z'));

        expect(rateLimiter.getResetTime('auth:login')).toBe(5 * 60 * 1000);
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
