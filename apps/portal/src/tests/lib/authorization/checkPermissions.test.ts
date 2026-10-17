/**
 * Tests for authorization/checkPermissions.ts
 *
 * Tests the backend-authoritative checkPermission and requirePermission paths.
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
  requirePermission,
} from '@/lib/authorization/checkPermissions';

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
