import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const state = vi.hoisted(() => ({
  auth: {
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' } as {
      id: string;
      tenant_id: string | null;
      full_name: string;
    },
    roles: [{ role: 'admin' }],
    hasRole: vi.fn((role: string) => role === 'admin'),
    hasAnyRole: vi.fn(() => true),
    canAccessRoute: vi.fn(() => true),
    isLoading: false,
    user: { id: 'u1' },
  },
  onboarding: {
    isLoading: false,
    shouldRedirect: false,
    redirectPath: null as string | null,
    error: null as unknown,
    refetch: vi.fn(),
  },
}));
const fetchPasswordChangeStatus = vi.hoisted(() => vi.fn());

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => state.auth }));

vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({
    getHomeRoute: () => '/dashboard',
    canAccessRoute: state.auth.canAccessRoute,
  }),
}));

vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => state.onboarding,
}));

vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus,
}));

vi.mock('@/lib/auth/securityAuditLogger', () => ({
  logUnauthorizedAccess: vi.fn(),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('@/components/auth/EmailVerificationGate', () => ({
  EmailVerificationGate: () => <div data-testid="email-verification" />,
}));

vi.mock('@/components/auth/SetupWizard', () => ({
  SetupWizard: () => <div data-testid="setup-wizard" />,
}));

vi.mock('@/components/auth/ChangePasswordPrompt', () => ({
  ChangePasswordPrompt: ({ onPasswordChanged }: { onPasswordChanged?: () => void }) => (
    <button data-testid="change-password" onClick={onPasswordChanged}>
      Complete password change
    </button>
  ),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title?: string; retry?: () => void }) => (
    <div data-testid={title === 'Unable to verify account setup' ? 'onboarding-status-error' : 'password-status-error'}>
      {title}
      {retry && <button onClick={retry}>{title === 'Unable to verify account setup' ? 'Retry account setup' : 'Retry password status'}</button>}
    </div>
  ),
}));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { parseWebSession } from '@/lib/auth/web-session/contract';
import { webSessionUser } from '@/lib/auth/web-session/user';
import {
  EMAIL,
  EMAIL_CONFIRMED_AT,
  TENANT_ID,
  USER_ID,
} from '@/tests/lib/auth/web-session/web-session-fake-backend';

function renderRoute(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="*" element={<div data-testid="protected-content" />} />
        </Route>
        <Route path="/setup-required" element={<div data-testid="setup-required" />} />
        <Route path="/" element={<div data-testid="access-denied" />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    fetchPasswordChangeStatus.mockReset().mockResolvedValue({
      must_change_password: false,
    });
    state.auth.profile = {
      id: 'u1',
      tenant_id: 't1',
      full_name: 'Test User',
    };
    state.auth.roles = [{ role: 'admin' }];
    state.auth.hasRole.mockImplementation((role: string) => role === 'admin');
    state.auth.hasAnyRole.mockReturnValue(true);
    state.auth.canAccessRoute.mockReturnValue(true);
    state.onboarding.isLoading = false;
    state.onboarding.shouldRedirect = false;
    state.onboarding.redirectPath = null;
    state.onboarding.error = null;
    state.onboarding.refetch.mockReset();
  });

  it('renders an authorized tenant route', async () => {
    renderRoute('/dashboard');

    expect(await screen.findByTestId('protected-content')).toBeInTheDocument();
  });

  it('allows a global platform administrator without a tenant', async () => {
    state.auth.profile = {
      id: 'u1',
      tenant_id: null,
      full_name: 'Platform Admin',
    };
    state.auth.roles = [{ role: 'platform_admin' }];
    state.auth.hasRole.mockImplementation(
      (role: string) => role === 'platform_admin'
    );

    renderRoute('/platform-admin/dashboard');

    expect(await screen.findByTestId('protected-content')).toBeInTheDocument();
    expect(screen.queryByTestId('setup-required')).not.toBeInTheDocument();
  });

  it('allows any authenticated user to reach mandatory MFA enrollment', async () => {
    state.auth.roles = [{ role: 'teacher' }];
    state.auth.hasRole.mockImplementation((role: string) => role === 'teacher');
    state.auth.canAccessRoute.mockReturnValue(false);

    renderRoute('/security/mfa');

    expect(await screen.findByTestId('protected-content')).toBeInTheDocument();
    expect(screen.queryByTestId('access-denied')).not.toBeInTheDocument();
  });

  it('releases the local forced-password gate after canonical completion', async () => {
    fetchPasswordChangeStatus.mockResolvedValueOnce({
      must_change_password: true,
    });
    renderRoute('/dashboard');

    const prompt = await screen.findByTestId('change-password');
    fireEvent.click(prompt);

    expect(await screen.findByTestId('protected-content')).toBeTruthy();
    expect(screen.queryByTestId('change-password')).toBeNull();
  });

  it('fails closed and retries when password status cannot be read', async () => {
    fetchPasswordChangeStatus.mockRejectedValueOnce(new Error('status timeout'));
    renderRoute('/dashboard');

    expect(await screen.findByTestId('password-status-error')).toBeTruthy();
    expect(screen.queryByTestId('protected-content')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Retry password status' }));

    expect(await screen.findByTestId('protected-content')).toBeTruthy();
  });

  it('INV-TRUTH-001: renders an onboarding read error before protected content or setup redirects', async () => {
    state.onboarding.error = new Error('profile unavailable');
    renderRoute('/dashboard');

    expect(await screen.findByTestId('onboarding-status-error')).toHaveTextContent('Unable to verify account setup');
    expect(screen.queryByTestId('protected-content')).toBeNull();
    expect(screen.queryByTestId('setup-required')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry account setup' }));
    expect(state.onboarding.refetch).toHaveBeenCalledTimes(1);
  });

  it('opens the password prompt when an ordinary API call is force-blocked', async () => {
    renderRoute('/dashboard');
    expect(await screen.findByTestId('protected-content')).toBeTruthy();

    fireEvent(window, new Event('brightpath:force-password-change'));

    expect(await screen.findByTestId('change-password')).toBeTruthy();
    expect(screen.queryByTestId('protected-content')).toBeNull();
  });

  it('opens the forced-password prompt even while the status read is pending', async () => {
    fetchPasswordChangeStatus.mockReturnValueOnce(new Promise(() => undefined));
    renderRoute('/dashboard');
    expect(await screen.findByRole('status')).toBeTruthy();

    fireEvent(window, new Event('brightpath:force-password-change'));

    expect(await screen.findByTestId('change-password')).toBeTruthy();
  });
});

/**
 * INV-SEC-028: production builds (VITE_ENV=production, as every deployment
 * config sets) gate on `user.email_confirmed_at`. A web-session identity must
 * carry the backend's read of the provider row, or every signed-in user would
 * be stopped at a gate whose resend ceremony is itself refused in this mode.
 */
describe('ProtectedRoute with a web-session identity in a production build', () => {
  const signedInAs = (emailConfirmedAt: string | null) => {
    const session = parseWebSession({
      principal: {
        userId: USER_ID,
        email: EMAIL,
        tenantId: TENANT_ID,
        scope: 'tenant',
        mustChangePassword: false,
        emailConfirmedAt,
      },
      csrfToken: 'A'.repeat(43),
      accessExpiresAt: '2026-10-07T00:05:00.000Z',
      idleExpiresAt: '2026-10-07T00:10:00.000Z',
      expiresAt: '2026-10-07T01:00:00.000Z',
    });
    expect(session).not.toBeNull();
    state.auth.user = webSessionUser(session!.principal);
  };
  const legacyUser = state.auth.user;

  beforeEach(() => {
    vi.stubEnv('VITE_ENV', 'production');
    fetchPasswordChangeStatus.mockReset().mockResolvedValue({
      must_change_password: false,
    });
    state.onboarding.error = null;
    state.onboarding.shouldRedirect = false;
    state.auth.canAccessRoute.mockReturnValue(true);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    state.auth.user = legacyUser;
  });

  it('admits a server-confirmed web-session user past the email verification gate', async () => {
    signedInAs(EMAIL_CONFIRMED_AT);
    renderRoute('/dashboard');

    expect(await screen.findByTestId('protected-content')).toBeTruthy();
    expect(screen.queryByTestId('email-verification')).toBeNull();
  });

  it('still gates a web-session user whose provider account row is unconfirmed', async () => {
    signedInAs(null);
    renderRoute('/dashboard');

    expect(await screen.findByTestId('email-verification')).toBeTruthy();
    expect(screen.queryByTestId('protected-content')).toBeNull();
  });
});
