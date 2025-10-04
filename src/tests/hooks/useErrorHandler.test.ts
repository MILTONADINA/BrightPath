import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useErrorHandler } from '@/hooks/useErrorHandler';
import { useNavigate } from 'react-router-dom';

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

describe('useErrorHandler', () => {
  it('should handle errors correctly', () => {
    const navigate = vi.fn();
    (useNavigate as any).mockReturnValue(navigate);

    const { result } = renderHook(() => useErrorHandler());
    
    const error = new Error('Test error');
    const appError = result.current.handleError(error, 'test-context');

    expect(appError).toBeDefined();
    expect(appError.message).toBeTruthy();
  });

  it('should navigate on auth errors', async () => {
    const navigate = vi.fn();
    (useNavigate as any).mockReturnValue(navigate);

    const { result } = renderHook(() => useErrorHandler());
    
    const authError = { message: 'auth error' };
    result.current.handleError(authError, 'test-context');

    await new Promise(resolve => setTimeout(resolve, 2100));
    expect(navigate).toHaveBeenCalledWith('/auth');
  });

  it('should navigate on permission errors', async () => {
    const navigate = vi.fn();
    (useNavigate as any).mockReturnValue(navigate);

    const { result } = renderHook(() => useErrorHandler());
    
    const permError = { code: '42501' };
    result.current.handleError(permError, 'test-context');

    await new Promise(resolve => setTimeout(resolve, 2100));
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });
});
