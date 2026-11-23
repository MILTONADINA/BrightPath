/**
 * US-05.4 / Feature 42 FR-001 on /auth (BFF mode): the sign-in page already
 * shows its own two-step step after a password login. The aal1 profile/roles
 * reads then answer 403 MFA_REQUIRED, which sets the in-memory MFA flag. That
 * flag must not navigate this page to /auth/mfa while its step is open: the
 * navigation remounted the step and dropped a code the user had typed (list A
 * run 192339, BP-IDENTITY-MFA-001: "element was detached", Verify disabled).
 * After the step elevates and the live reads succeed, the flag is cleared so
 * releasing the step never sends an aal2 session to /auth/mfa.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { clearMfaRequired, isMfaRequired, markMfaRequired } from '@/lib/web-session/mfa-requirement';

const refreshUserData = vi.fn<() => Promise<void>>();
const principal = vi.hoisted(() => ({ current: { mfaRequired: true } as { mfaRequired: boolean } | null }));

vi.mock('@/hooks/useAuthRedirect', () => ({
  useAuthRedirect: () => ({ user: null, isLoading: false, showRedirectMessage: false, refreshUserData }),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/lib/api/auth/web-session', () => ({
  currentWebSessionPrincipal: () => principal.current,
  webSessionLogout: vi.fn(() => Promise.resolve()),
}));
vi.mock('@/lib/web-session/session-mode', () => ({ getPortalSessionMode: () => 'bff' }));
vi.mock('@/components/auth-ceremonies/mfa/SignInMfaStep', () => ({
  SignInMfaStep: ({ onElevated }: { onElevated: (p: unknown) => void }) => (
    <div>
      <input aria-label="code" defaultValue="" />
      <button type="button" onClick={() => onElevated({ assurance: 'aal2', mfaRequired: false })}>
        elevate
      </button>
    </div>
  ),
}));

import Auth from '@/pages/Auth';

function renderAuth() {
  return render(
    <MemoryRouter initialEntries={['/auth']}>
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route path="/auth/mfa" element={<p>ceremony page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('/auth sign-in step and the MFA_REQUIRED redirect', () => {
  beforeEach(() => {
    clearMfaRequired();
    principal.current = { mfaRequired: true };
    refreshUserData.mockReset();
  });

  it('keeps the open step (and the typed code) when an aal1 read answers MFA_REQUIRED', () => {
    renderAuth();
    const input = screen.getByLabelText('code');
    fireEvent.change(input, { target: { value: '123456' } });

    act(() => markMfaRequired());

    expect(screen.queryByText('ceremony page')).toBeNull();
    expect(screen.getByLabelText('code')).toBe(input);
    expect((screen.getByLabelText('code') as HTMLInputElement).value).toBe('123456');
  });

  it('after elevation and a successful reload the flag is cleared and the page never goes to /auth/mfa', async () => {
    refreshUserData.mockResolvedValue(undefined);
    renderAuth();
    act(() => markMfaRequired());

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'elevate' })); });

    expect(refreshUserData).toHaveBeenCalledTimes(1);
    expect(isMfaRequired()).toBe(false);
    expect(screen.queryByText('ceremony page')).toBeNull();
  });

  it('with no step open, an MFA_REQUIRED principal is still sent to /auth/mfa', () => {
    principal.current = null;
    renderAuth();

    act(() => markMfaRequired());

    expect(screen.getByText('ceremony page')).toBeTruthy();
  });
});
