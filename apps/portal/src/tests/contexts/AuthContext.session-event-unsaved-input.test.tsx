import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useContext, useEffect, useState } from 'react';
import { UNSAFE_NavigationContext, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { TestMemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { mockNavigate, queryClient, webSession } from './AuthContext.fixtures';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { UnsavedInputGuardProvider } from '@/components/unsaved-input/UnsavedInputGuardProvider';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { FINANCE_AUTHORITY_CHANGED_EVENT } from '@/lib/finance-authority-cache';
import { toast } from 'sonner';
vi.mock('sonner', () => ({ toast: { warning: vi.fn(), info: vi.fn(), error: vi.fn() } }));

function LocationProbe() {
  const { navigator } = useContext(UNSAFE_NavigationContext);
  const { pathname } = useLocation();
  useEffect(() => {
    mockNavigate.mockImplementation((to: string) => navigator.replace(to));
  }, [navigator]);
  return <span data-testid="path">{pathname}</span>;
}
function Editor() {
  const [value, setValue] = useState('');
  useUnsavedInputGuard(value !== '');
  return (
    <input aria-label="Business draft" value={value} onChange={(e) => setValue(e.target.value)} />
  );
}
function SessionView() {
  const { user, isLoading, signOut } = useAuth();
  useEffect(() => {
    if (!user && !isLoading) mockNavigate('/auth');
  }, [user, isLoading]);
  return (
    <>
      <span data-testid="identity">{user?.id ?? 'signed-out'}</span>
      {user && <Editor />}
      <button onClick={() => void signOut()}>Sign out</button>
    </>
  );
}
async function mount() {
  render(
    <TestMemoryRouter initialEntries={['/editor']}>
      <QueryClientProvider client={queryClient}>
        <UnsavedInputGuardProvider>
          <LocationProbe />
          <AuthProvider>
            <SessionView />
          </AuthProvider>
        </UnsavedInputGuardProvider>
      </QueryClientProvider>
    </TestMemoryRouter>
  );
  await screen.findByLabelText('Business draft');
  await waitFor(() => expect(webSession.listeners).toHaveLength(1));
}
function emit(event: string, principal: { userId: string } | null) {
  act(() => {
    webSession.listeners[0]?.(event, principal);
  });
}
describe('G5.8 actual session events before authority teardown', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryClient.clear();
    sessionStorage.clear();
    webSession.principal = { userId: 'u1' };
    webSession.status.mockResolvedValue(webSession.principal);
    webSession.logout.mockResolvedValue(undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async (input: string) =>
          new Response(
            JSON.stringify({
              data: input.endsWith('/users/me/profile')
                ? { id: 'u1', status: 'active', tenant_id: 'tenant', organization_id: 'school' }
                : { roles: ['admin'], authorityVersion: `v1:${'a'.repeat(64)}` },
            }),
            { status: 200 }
          )
      )
    );
  });
  it('SIGNED_OUT discloses dirty loss before unmount, dismisses a pending guard and never persists input', async () => {
    await mount();
    fireEvent.change(screen.getByLabelText('Business draft'), {
      target: { value: 'unsaved business input' },
    });
    const localWrite = vi.spyOn(Storage.prototype, 'setItem');
    const noticeValues: string[] = [];
    vi.mocked(toast.warning).mockImplementation(() => {
      const input = screen.getByLabelText<HTMLInputElement>('Business draft');
      noticeValues.push(input.value);
      return 'notice';
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByRole('dialog', { name: 'Leave this page?' });
    emit('SIGNED_OUT', null);
    expect(screen.getByTestId('identity')).toHaveTextContent('signed-out');
    expect(screen.queryByLabelText('Business draft')).toBeNull();
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/auth'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining('was not saved'));
    expect(noticeValues).toEqual(['unsaved business input']);
    expect(
      localWrite.mock.calls.some((call) => JSON.stringify(call).includes('unsaved business input'))
    ).toBe(false);
    expect(webSession.logout).not.toHaveBeenCalled();
    emit('SIGNED_OUT', null);
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });
  it('authority invalidation discloses before remounting dirty fields and cancels pending discard', async () => {
    await mount();
    fireEvent.change(screen.getByLabelText('Business draft'), {
      target: { value: 'old authority draft' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByRole('dialog', { name: 'Leave this page?' });
    act(() => window.dispatchEvent(new Event(FINANCE_AUTHORITY_CHANGED_EVENT)));
    expect(screen.getByLabelText('Business draft')).toHaveValue('');
    expect(toast.warning).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(webSession.logout).not.toHaveBeenCalled();
  });
  it('clean SIGNED_OUT tears down without a loss notice', async () => {
    await mount();
    emit('SIGNED_OUT', null);
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/auth'));
    expect(toast.warning).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('confirmed voluntary logout followed by SIGNED_OUT does not claim unexpected loss', async () => {
    webSession.logout.mockImplementation(async () => {
      webSession.listeners[0]?.('SIGNED_OUT', null);
    });
    await mount();
    fireEvent.change(screen.getByLabelText('Business draft'), {
      target: { value: 'discarded deliberately' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(webSession.logout).toHaveBeenCalledTimes(1));
    expect(toast.warning).not.toHaveBeenCalled();
  });
});
