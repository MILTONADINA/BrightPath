/**
 * A same-identity session refresh must not unmount the screen (feature 19 list-A journey
 * BP-FEE-POLICY-PUBLISH-001; feature 42 FR-008 CSRF re-derivation).
 *
 * A generic 403 on an unsafe request makes the shared client re-derive the CSRF proof through a
 * session status read. That read notifies the session listeners, and the auth provider then hands
 * out NEW `user` and `profile` objects for the SAME person. The guard used to key its password
 * status check on those object identities, so it showed its blocking spinner again and unmounted
 * the page: an open dialog, its refusal message and anything typed were lost.
 */
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

interface GuardAuth {
  user: { id: string } | null;
  profile: { id: string; tenant_id: string | null; school_id: string | null } | null;
  roles: Array<{ role: string }>;
  isLoading: boolean;
  hasRole: (role: string) => boolean;
  hasAnyRole: (roles: string[]) => boolean;
}

const personA = (): GuardAuth => ({
  user: { id: 'u1' },
  profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
  roles: [{ role: 'admin' }],
  isLoading: false,
  hasRole: (role) => role === 'admin',
  hasAnyRole: () => true,
});

const state = vi.hoisted((): { auth: GuardAuth | null } => ({ auth: null }));
const fetchPasswordChangeStatus = vi.hoisted(() => vi.fn());

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => state.auth }));
vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({
    getHomeRoute: () => '/dashboard',
    canAccessRoute: () => true,
    isCapabilityLoading: false,
  }),
}));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false,
    shouldRedirect: false,
    redirectPath: null,
    error: null,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/lib/api/profile', () => ({ fetchPasswordChangeStatus }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn() }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/components/auth/EmailVerificationGate', () => ({
  EmailVerificationGate: () => <div data-testid="email-verification" />,
}));
vi.mock('@/components/auth/SetupWizard', () => ({ SetupWizard: () => <div data-testid="setup-wizard" /> }));
vi.mock('@/components/auth/ChangePasswordPrompt', () => ({
  ChangePasswordPrompt: () => <div data-testid="change-password" />,
}));

import { ProtectedRoute } from '@/components/ProtectedRoute';

/** Stands in for a screen holding unsaved state: an open dialog showing a refusal. */
function ScreenWithDialog() {
  const [refusal, setRefusal] = useState<string | null>(null);
  return (
    <div data-testid="screen">
      <button onClick={() => setRefusal('Not permitted')}>Publish</button>
      {refusal && <div role="alert">{refusal}</div>}
    </div>
  );
}

// A function: a re-render must hand React new elements, or it reuses the previous render.
const tree = () => (
  <MemoryRouter initialEntries={['/finance/fee-drafts']}>
    <Routes>
      <Route element={<ProtectedRoute />}>
        <Route path="*" element={<ScreenWithDialog />} />
      </Route>
    </Routes>
  </MemoryRouter>
);

describe('ProtectedRoute across a same-identity session refresh', () => {
  beforeEach(() => {
    state.auth = personA();
    fetchPasswordChangeStatus.mockReset();
    fetchPasswordChangeStatus.mockResolvedValue({ must_change_password: false });
  });

  it('keeps the screen mounted, with its refusal alert, when the session hands out new objects for the same person', async () => {
    const view = render(tree());
    fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Not permitted');

    // The session status read after a generic 403: same person, new object identities.
    state.auth = personA();
    view.rerender(tree());

    expect(screen.queryByRole('status', { name: 'Loading' })).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('Not permitted');
    expect(fetchPasswordChangeStatus).toHaveBeenCalledTimes(1);
  });

  it('checks password status again when a different person signs in', async () => {
    const view = render(tree());
    await screen.findByTestId('screen');
    expect(fetchPasswordChangeStatus).toHaveBeenCalledTimes(1);

    state.auth = { ...personA(), user: { id: 'u2' }, profile: { id: 'u2', tenant_id: 't1', school_id: 's1' } };
    view.rerender(tree());

    await screen.findByTestId('screen');
    expect(fetchPasswordChangeStatus).toHaveBeenCalledTimes(2);
  });
});
