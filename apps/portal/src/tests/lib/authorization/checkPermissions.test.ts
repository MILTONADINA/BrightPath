/**
 * Tests for authorization/checkPermissions.ts
 *
 * Tests checkPermission, checkRolePermission, requirePermission
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: vi.fn(),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn(), debug: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  checkPermission,
  checkRolePermission,
  requirePermission,
} from '@/lib/authorization/checkPermissions';
import type { AppRole } from '@/types/roles';

describe('checkPermissions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---------- checkPermission (async/backend) ----------
  describe('checkPermission', () => {
    it('returns allowed: true when backend allows', async () => {
      vi.mocked(backendApi.post).mockResolvedValue({
        data: { allowed: true },
      } as never);

      const result = await checkPermission('user1', 'read', 'students');
      expect(result.allowed).toBe(true);
      expect(backendApi.post).toHaveBeenCalledWith('/auth/permissions/check', {
        userId: 'user1',
        action: 'read',
        entityType: 'students',
        entityId: undefined,
      });
    });

    it('returns allowed: false when backend denies', async () => {
      vi.mocked(backendApi.post).mockResolvedValue({
        data: { allowed: false, reason: 'Insufficient permissions' },
      } as never);

      const result = await checkPermission('user1', 'delete', 'students');
      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Insufficient permissions');
    });

    it('passes entityId when provided', async () => {
      vi.mocked(backendApi.post).mockResolvedValue({
        data: { allowed: true },
      } as never);

      await checkPermission('user1', 'update', 'students', 'student123');
      expect(backendApi.post).toHaveBeenCalledWith('/auth/permissions/check', {
        userId: 'user1',
        action: 'update',
        entityType: 'students',
        entityId: 'student123',
      });
    });

    it('fails closed on error (returns denied)', async () => {
      vi.mocked(backendApi.post).mockRejectedValue(new Error('Network error'));

      const result = await checkPermission('user1', 'read', 'students');
      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Permission check failed');
    });
  });

  // ---------- checkRolePermission (client-side) ----------
  describe('checkRolePermission', () => {
    it('platform_admin has all permissions', () => {
      expect(checkRolePermission(['platform_admin' as AppRole], 'delete', 'students')).toBe(true);
      expect(checkRolePermission(['platform_admin' as AppRole], 'anything', 'anything')).toBe(true);
    });

    it('owner can CRUD students', () => {
      const roles: AppRole[] = ['owner' as AppRole];
      expect(checkRolePermission(roles, 'create', 'students')).toBe(true);
      expect(checkRolePermission(roles, 'read', 'students')).toBe(true);
      expect(checkRolePermission(roles, 'update', 'students')).toBe(true);
      expect(checkRolePermission(roles, 'delete', 'students')).toBe(true);
    });

    it('teacher can create/read/update grades but not delete', () => {
      const roles: AppRole[] = ['teacher' as AppRole];
      expect(checkRolePermission(roles, 'create', 'grades')).toBe(true);
      expect(checkRolePermission(roles, 'read', 'grades')).toBe(true);
      expect(checkRolePermission(roles, 'update', 'grades')).toBe(true);
      expect(checkRolePermission(roles, 'delete', 'grades')).toBe(false);
    });

    it('student can only read grades', () => {
      const roles: AppRole[] = ['student' as AppRole];
      expect(checkRolePermission(roles, 'read', 'grades')).toBe(true);
      expect(checkRolePermission(roles, 'create', 'grades')).toBe(false);
      expect(checkRolePermission(roles, 'update', 'grades')).toBe(false);
    });

    it('parent can read students and invoices', () => {
      const roles: AppRole[] = ['parent' as AppRole];
      expect(checkRolePermission(roles, 'read', 'students')).toBe(true);
      expect(checkRolePermission(roles, 'read', 'invoices')).toBe(true);
      expect(checkRolePermission(roles, 'create', 'students')).toBe(false);
    });

    it('finance can manage invoices but not students', () => {
      const roles: AppRole[] = ['finance' as AppRole];
      expect(checkRolePermission(roles, 'create', 'invoices')).toBe(true);
      expect(checkRolePermission(roles, 'delete', 'invoices')).toBe(true);
      expect(checkRolePermission(roles, 'create', 'students')).toBe(false);
    });

    it('hod can verify assessments', () => {
      const roles: AppRole[] = ['hod' as AppRole];
      expect(checkRolePermission(roles, 'verify', 'assessments')).toBe(true);
      expect(checkRolePermission(roles, 'verify', 'grades')).toBe(true);
      expect(checkRolePermission(roles, 'create', 'grades')).toBe(false);
    });

    it('returns false for unknown entity types', () => {
      expect(checkRolePermission(['teacher' as AppRole], 'read', 'nonexistent')).toBe(false);
    });

    it('returns false for empty roles array', () => {
      expect(checkRolePermission([], 'read', 'students')).toBe(false);
    });

    it('checks multiple roles (any match succeeds)', () => {
      const roles: AppRole[] = ['student' as AppRole, 'teacher' as AppRole];
      // Student can't create grades, but teacher can
      expect(checkRolePermission(roles, 'create', 'grades')).toBe(true);
    });
  });

  // ---------- requirePermission ----------
  describe('requirePermission', () => {
    it('resolves when permission allowed', async () => {
      vi.mocked(backendApi.post).mockResolvedValue({
        data: { allowed: true },
      } as never);

      await expect(
        requirePermission('user1', 'read', 'students')
      ).resolves.toBeUndefined();
    });

    it('throws when permission denied', async () => {
      vi.mocked(backendApi.post).mockResolvedValue({
        data: { allowed: false, reason: 'No access' },
      } as never);

      await expect(
        requirePermission('user1', 'delete', 'students')
      ).rejects.toThrow('No access');
    });

    it('throws with default message when no reason given', async () => {
      vi.mocked(backendApi.post).mockResolvedValue({
        data: { allowed: false },
      } as never);

      await expect(
        requirePermission('user1', 'delete', 'students')
      ).rejects.toThrow('Permission denied');
    });
  });
});
