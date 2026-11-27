/**
 * US-05.4 / Feature 42 FR-001 on /auth (BFF mode), during the password login
 * itself: the aal1 reads made while the login request is in flight answer 403
 * MFA_REQUIRED and set the in-memory flag before the page has opened its own
 * two-step step. The page must not navigate to /auth/mfa in that window: the
 * navigation mounted a second, empty step after this page had shown its own,
 * so a code typed into the first was dropped (list A run 055331,
 * BP-IDENTITY-MFA-001: code box empty, Verify disabled until the timeout).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { clearMfaRequired, markMfaRequired } from '@/lib/web-session/mfa-requirement';

const principal = vi.hoisted(() => ({ current: null as { mfaRequired: boolean } | null }));
const login = vi.hoisted(() => ({ resolve: null as null | ((r: { success: boolean }) => void) }));

vi.mock('@/hooks/useAuthRedirect', () => ({
  useAuthRedirect: () => ({ user: null, isLoading: false, showRedirectMessage: false, refreshUserData: vi.fn() }),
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
vi.mock('@/lib/auth/usernameAuth', () => ({
  loginWithUsernameOrEmail: () =>
    new Promise<{ success: boolean }>((resolve) => {
      login.resolve = resolve;
    }),
}));
vi.mock('@/components/auth-ceremonies/mfa/SignInMfaStep', () => ({
  SignInMfaStep: () => <input aria-label="code" defaultValue="" />,
}));

import Auth from '@/pages/Auth';

describe('/auth password login answered by MFA_REQUIRED', () => {
  beforeEach(() => {
    clearMfaRequired();
    principal.current = null;
    login.resolve = null;
  });

  it('US-05.4: opens this page\'s own step and never navigates to /auth/mfa while the login is in flight', async () => {
    render(
      <MemoryRouter initialEntries={['/auth']}>
        <Routes>
          <Route path="/auth" element={<Auth />} />
          <Route path="/auth/mfa" element={<p>ceremony page</p>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'a@example.org' } });
    fireEvent.change(screen.getByLabelText(/password/i, { selector: 'input' }), { target: { value: 'pw' } });
    fireEvent.submit(screen.getByLabelText(/email/i).closest('form') as HTMLFormElement);

    // The aal1 reads answer MFA_REQUIRED before the login promise resolves.
    act(() => markMfaRequired());
    expect(screen.queryByText('ceremony page')).toBeNull();

    principal.current = { mfaRequired: true };
    await act(async () => login.resolve?.({ success: true }));

    expect(screen.queryByText('ceremony page')).toBeNull();
    expect(screen.getByLabelText('code')).toBeTruthy();
  });
});
