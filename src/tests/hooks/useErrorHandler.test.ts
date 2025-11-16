import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useErrorHandler } from '@/hooks/useErrorHandler';
import { useNavigate } from 'react-router-dom';
import { ErrorHandler } from '@/lib/error-handler';

vi.mock('react-router-dom', () => ({
  useNavigate: vi.fn(),
}));

vi.mock('@/lib/logger', () => ({
  logger: {
    error: vi.fn(),
  },
}));

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
  },
}));

vi.mock('@/integrations/supabase/client.ts', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
    },
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: null }),
        }),
      }),
    }),
  },
}));

describe('useErrorHandler', () => {
  it('should handle errors correctly', async () => {
    const navigate = vi.fn();
    (useNavigate as { mockReturnValue: (fn: () => void) => void }).mockReturnValue(navigate);

    const { result } = renderHook(() => useErrorHandler());

    const error = new Error('Test error');
    const appError = await result.current.handleError(error, 'test-context');

    expect(appError).toBeDefined();
    expect(appError.message).toBeTruthy();
  });

  it('should navigate on auth errors', async () => {
    const navigate = vi.fn();
    (useNavigate as { mockReturnValue: (fn: () => void) => void }).mockReturnValue(navigate);

    const { result } = renderHook(() => useErrorHandler());

    const authError = { message: 'auth error' };
    await result.current.handleError(authError, 'test-context');

    await new Promise(resolve => setTimeout(resolve, 2100));
    expect(navigate).toHaveBeenCalledWith('/auth');
  });

  it('should navigate on permission errors', async () => {
    const navigate = vi.fn();
    (useNavigate as { mockReturnValue: (fn: () => void) => void }).mockReturnValue(navigate);

    const { result } = renderHook(() => useErrorHandler());

    const permError = { code: '42501' };
    await result.current.handleError(permError, 'test-context');

    await new Promise(resolve => setTimeout(resolve, 2100));
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });
});
