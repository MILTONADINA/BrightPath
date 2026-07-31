import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => state.auth }));

vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({
    getHomeRoute: () => '/dashboard',
    canAccessRoute: state.auth.canAccessRoute,
  }),
}));

vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false,
    shouldRedirect: false,
    redirectPath: null,
  }),
}));

vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn().mockResolvedValue({
    must_change_password: false,
  }),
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
  ChangePasswordPrompt: () => <div data-testid="change-password" />,
}));

import { ProtectedRoute } from '@/components/ProtectedRoute';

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
    state.auth.profile = {
      id: 'u1',
      tenant_id: 't1',
      full_name: 'Test User',
    };
    state.auth.roles = [{ role: 'admin' }];
    state.auth.hasRole.mockImplementation((role: string) => role === 'admin');
    state.auth.hasAnyRole.mockReturnValue(true);
    state.auth.canAccessRoute.mockReturnValue(true);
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
});
