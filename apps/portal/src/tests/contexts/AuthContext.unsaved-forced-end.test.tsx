import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react';
import { useContext, useEffect, type ReactNode } from 'react';
import { UNSAFE_NavigationContext, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { mockNavigate, queryClient, webSession } from './AuthContext.fixtures';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { UnsavedInputGuardProvider } from '@/components/unsaved-input/UnsavedInputGuardProvider';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { toast } from 'sonner';

vi.mock('sonner', () => ({ toast: { warning: vi.fn(), info: vi.fn(), error: vi.fn() } }));

function NavigationProbe() {
  const { navigator } = useContext(UNSAFE_NavigationContext);
  const location = useLocation();
  useEffect(() => {
    mockNavigate.mockImplementation((to: string, options?: { replace?: boolean }) => {
      if (options?.replace) navigator.replace(to);
      else navigator.push(to);
    });
  }, [navigator]);
  return <span data-testid="auth-path">{location.pathname}</span>;
}

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter initialEntries={['/editor']}>
      <QueryClientProvider client={queryClient}>
        <UnsavedInputGuardProvider>
          <NavigationProbe />
          <AuthProvider>{children}</AuthProvider>
        </UnsavedInputGuardProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

/** A mounted screen that reports `dirty`, and the auth API it signs out through. */
function useScreenAndAuth(dirty: boolean) {
  useUnsavedInputGuard(dirty);
  return useAuth();
}

describe('G5.8 forced session end with unsaved input', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    webSession.principal = null;
    webSession.status.mockReset();
    webSession.status.mockResolvedValue(null);
    webSession.logout.mockReset();
    webSession.logout.mockResolvedValue(undefined);
    webSession.refresh.mockReset();
    webSession.refresh.mockResolvedValue(null);
  });

  it('a forced end while a screen is dirty says the input was not saved', async () => {
    const { result } = renderHook(useScreenAndAuth, {
      wrapper: Wrapper,
      initialProps: true,
    });

    await act(async () => {
      await result.current.signOut({ forced: true });
    });

    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining('was not saved'));
    expect(webSession.logout).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('auth-path')).toHaveTextContent(/^\/$/);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a forced end with no dirty screen says nothing about input', async () => {
    const { result } = renderHook(useScreenAndAuth, {
      wrapper: Wrapper,
      initialProps: false,
    });

    await act(async () => {
      await result.current.signOut({ forced: true });
    });

    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('a dead refresh leaves a dirty screen without waiting for a discard decision', async () => {
    const { result } = renderHook(useScreenAndAuth, { wrapper: Wrapper, initialProps: true });
    await act(async () => {
      await result.current.refreshToken();
    });
    expect(webSession.refresh).toHaveBeenCalledTimes(1);
    expect(webSession.logout).toHaveBeenCalledTimes(1);
    expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining('was not saved'));
    expect(screen.getByTestId('auth-path')).toHaveTextContent(/^\/$/);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Stay prevents user sign-out, but a later forced end dismisses the pending warning', async () => {
    const { result } = renderHook(useScreenAndAuth, { wrapper: Wrapper, initialProps: true });
    act(() => {
      void result.current.signOut();
    });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(webSession.logout).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(webSession.logout).not.toHaveBeenCalled();
    expect(screen.getByTestId('auth-path')).toHaveTextContent('/editor');
    act(() => {
      void result.current.signOut();
    });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await act(async () => {
      await result.current.signOut({ forced: true });
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(webSession.logout).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('auth-path')).toHaveTextContent(/^\/$/);
  });

  it('confirmed user sign-out navigates once without a forced-loss notice', async () => {
    const { result } = renderHook(useScreenAndAuth, { wrapper: Wrapper, initialProps: true });
    act(() => {
      void result.current.signOut();
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(screen.getByTestId('auth-path')).toHaveTextContent(/^\/$/));
    expect(webSession.logout).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(toast.warning).not.toHaveBeenCalled();
  });
});
