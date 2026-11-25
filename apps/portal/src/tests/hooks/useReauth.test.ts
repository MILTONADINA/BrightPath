import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    user: { id: 'user-123', email: 'test@example.com' },
  })),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

const { mockCheckReauthRequired, mockPerformReauth, mockLogSensitiveAction } = vi.hoisted(() => ({
  mockCheckReauthRequired: vi.fn().mockResolvedValue(false),
  mockPerformReauth: vi.fn().mockResolvedValue({ success: true }),
  mockLogSensitiveAction: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/auth/reauth', () => ({
  checkReauthRequired: mockCheckReauthRequired,
  performReauth: mockPerformReauth,
  logSensitiveAction: mockLogSensitiveAction,
}));

import { useReauth } from '@/hooks/useReauth';
import { useAuth } from '@/contexts/AuthContext';

describe('useReauth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 'user-123', email: 'test@example.com' },
    } as never);
    mockCheckReauthRequired.mockResolvedValue(false);
    mockPerformReauth.mockResolvedValue({ success: true });
    mockLogSensitiveAction.mockResolvedValue(undefined);
  });

  describe('return shape', () => {
    it('returns all expected fields', async () => {
      const { result } = renderHook(() =>
        useReauth({ entityType: 'financial_data' })
      );

      await act(async () => {});

      expect(result.current).toHaveProperty('isReauthRequired');
      expect(result.current).toHaveProperty('isChecking');
      expect(result.current).toHaveProperty('isReauthing');
      expect(result.current).toHaveProperty('reauth');
      expect(result.current).toHaveProperty('checkReauth');
    });
  });

  describe('initial check', () => {
    it('starts with isChecking=true when user is present', () => {
      mockCheckReauthRequired.mockReturnValue(new Promise(() => {}));

      const { result } = renderHook(() =>
        useReauth({ entityType: 'grades' })
      );

      expect(result.current.isChecking).toBe(true);
    });

    it('sets isChecking=false after check completes', async () => {
      const { result } = renderHook(() =>
        useReauth({ entityType: 'grades' })
      );

      await act(async () => {});
      expect(result.current.isChecking).toBe(false);
    });

    it('sets isReauthRequired=false when not required', async () => {
      mockCheckReauthRequired.mockResolvedValue(false);

      const { result } = renderHook(() =>
        useReauth({ entityType: 'grades' })
      );

      await act(async () => {});
      expect(result.current.isReauthRequired).toBe(false);
    });

    it('sets isReauthRequired=true when reauth is required', async () => {
      mockCheckReauthRequired.mockResolvedValue(true);

      const { result } = renderHook(() =>
        useReauth({ entityType: 'financial_data', actionType: 'modify' })
      );

      await act(async () => {});
      expect(result.current.isReauthRequired).toBe(true);
    });

    it('passes actionType to checkReauthRequired', async () => {
      renderHook(() =>
        useReauth({ entityType: 'salary', actionType: 'modify' })
      );

      await act(async () => {});
      expect(mockCheckReauthRequired).toHaveBeenCalledWith(
        'user-123',
        'modify',
        'salary'
      );
    });

    it('defaults actionType to "view"', async () => {
      renderHook(() => useReauth({ entityType: 'grades' }));

      await act(async () => {});
      expect(mockCheckReauthRequired).toHaveBeenCalledWith(
        'user-123',
        'view',
        'grades'
      );
    });
  });

  describe('when no user', () => {
    it('does not call checkReauthRequired', async () => {
      vi.mocked(useAuth).mockReturnValue({ user: null } as never);

      renderHook(() => useReauth({ entityType: 'grades' }));

      await act(async () => {});
      expect(mockCheckReauthRequired).not.toHaveBeenCalled();
    });

    it('sets isChecking=false immediately', async () => {
      vi.mocked(useAuth).mockReturnValue({ user: null } as never);

      const { result } = renderHook(() =>
        useReauth({ entityType: 'grades' })
      );

      await act(async () => {});
      expect(result.current.isChecking).toBe(false);
    });
  });

  describe('reauth()', () => {
    it('returns success=false when no user', async () => {
      vi.mocked(useAuth).mockReturnValue({ user: null } as never);

      const { result } = renderHook(() =>
        useReauth({ entityType: 'grades' })
      );

      await act(async () => {});

      let outcome: { success: boolean; error?: string } | undefined;
      await act(async () => {
        outcome = await result.current.reauth('password123');
      });

      expect(outcome?.success).toBe(false);
      expect(outcome?.error).toContain('Not authenticated');
    });

    it('calls performReauth with the password and no elevation by default', async () => {
      const { result } = renderHook(() =>
        useReauth({ entityType: 'grades' })
      );

      await act(async () => {});
      await act(async () => {
        await result.current.reauth('my-secret-password');
      });

      // feature-42 FR-009 (BP-SESSION-ELEVATE-001): reauth takes the password
      // plus an optional purpose-bound elevation, so the password-only call
      // forwards `undefined` rather than inventing one.
      expect(mockPerformReauth).toHaveBeenCalledWith('my-secret-password', undefined);
    });

    it('clears isReauthRequired on successful reauth', async () => {
      mockCheckReauthRequired.mockResolvedValue(true);
      mockPerformReauth.mockResolvedValue({ success: true });

      const { result } = renderHook(() =>
        useReauth({ entityType: 'salary' })
      );

      await act(async () => {});
      expect(result.current.isReauthRequired).toBe(true);

      await act(async () => {
        await result.current.reauth('correct-password');
      });

      expect(result.current.isReauthRequired).toBe(false);
    });

    it('logs sensitive action on success', async () => {
      mockPerformReauth.mockResolvedValue({ success: true });

      const { result } = renderHook(() =>
        useReauth({ entityType: 'payroll', entityId: 'e1', actionType: 'modify' })
      );

      await act(async () => {});
      await act(async () => {
        await result.current.reauth('pwd');
      });

      expect(mockLogSensitiveAction).toHaveBeenCalledWith(
        'modify',
        'payroll',
        'e1'
      );
    });

    it('returns error from performReauth when reauth fails', async () => {
      mockPerformReauth.mockResolvedValue({ success: false, error: 'Wrong password' });

      const { result } = renderHook(() =>
        useReauth({ entityType: 'grades' })
      );

      await act(async () => {});

      let outcome: { success: boolean; error?: string } | undefined;
      await act(async () => {
        outcome = await result.current.reauth('wrong-pwd');
      });

      expect(outcome?.success).toBe(false);
      expect(outcome?.error).toBe('Wrong password');
    });

    it('sets isReauthing=true during reauth and false after', async () => {
      let resolveReauth!: (v: { success: boolean }) => void;
      mockPerformReauth.mockReturnValue(
        new Promise<{ success: boolean }>((resolve) => {
          resolveReauth = resolve;
        })
      );

      const { result } = renderHook(() =>
        useReauth({ entityType: 'grades' })
      );

      await act(async () => {});

      act(() => {
        result.current.reauth('pwd');
      });

      expect(result.current.isReauthing).toBe(true);

      await act(async () => {
        resolveReauth({ success: true });
      });

      expect(result.current.isReauthing).toBe(false);
    });
  });

  describe('error handling', () => {
    it('fails safe (isReauthRequired=true) when check throws', async () => {
      mockCheckReauthRequired.mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() =>
        useReauth({ entityType: 'grades' })
      );

      await act(async () => {});
      expect(result.current.isReauthRequired).toBe(true);
      expect(result.current.isChecking).toBe(false);
    });
  });
});
