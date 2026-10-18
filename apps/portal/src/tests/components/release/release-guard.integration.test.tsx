/**
 * INV-AUTHZ-034 / UX-NAV-AC-001 — deep links through the REAL guard, hook,
 * policy, registry and navigation, with only the discovery transport and the
 * shell chrome replaced.
 *
 * Disabled, undeclared and stale-capability routes must be safely denied with a
 * clear state; a refusal must read as "nothing available" without hiding the
 * shell or sign-in; an outage must read as a retryable error, never as an empty
 * release; and with the flag off none of it exists.
 */
import { act, fireEvent, render, screen, waitFor, configure } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A real lazy chunk, the navigation graph and a loaded CI worker can each take
// longer than Testing Library's one-second default to settle.
configure({ asyncUtilTimeout: 5000 });

const fetchReleaseDiscovery = vi.hoisted(() => vi.fn());
// Stable identities: ProtectedRoute's password-status effect depends on them.
const auth = vi.hoisted(() => ({
  profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User', email: 'a@example.test' },
  roles: [{ role: 'admin' }],
  hasRole: (role: string) => role === 'admin',
  hasAnyRole: (roles: string[]) => roles.includes('admin'),
  isLoading: false,
  user: { id: 'u1' },
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/lib/api/release-discovery', () => ({ fetchReleaseDiscovery }));
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({ subscription: null, hasFeature: async () => true }),
}));
vi.mock('@/lib/api/hod', () => ({ fetchHodCapabilities: vi.fn().mockResolvedValue({ verifyGrades: false }) }));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false,
    shouldRedirect: false,
    redirectPath: null,
    error: null,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn().mockResolvedValue({ must_change_password: false }),
}));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/components/auth/EmailVerificationGate', () => ({ EmailVerificationGate: () => null }));
vi.mock('@/components/auth/SetupWizard', () => ({ SetupWizard: () => null }));
vi.mock('@/components/auth/ChangePasswordPrompt', () => ({ ChangePasswordPrompt: () => null }));
vi.mock('@/components/layout/RoleBasedLayout', () => ({
  RoleBasedLayout: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="shell">{children}</div>
  ),
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title?: string; retry?: () => void }) => (
    <div role="alert">
      <span>{title}</span>
      <button onClick={retry}>Retry</button>
    </div>
  ),
}));

const SUBJECTS = 'http.SubjectsController.findAll';
const USERS = 'http.UsersProfilePagesController.list';
const profile = (...ops: string[]) => ({
  kind: 'PROFILE_SELECTED' as const,
  operations: new Set(ops),
  manifestDigest: 'sha256:aaa',
  generation: 1,
});

async function mount(path: string) {
  const { ProtectedRoute } = await import('@/components/ProtectedRoute');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="*" element={<div data-testid="page" />} />
          </Route>
          <Route path="/" element={<div data-testid="redirected" />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetModules();
  fetchReleaseDiscovery.mockReset();
  auth.roles = [{ role: 'admin' }];
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('with profile-driven navigation on', () => {
  beforeEach(() => vi.stubEnv('VITE_RELEASE_DISCOVERY', 'true'));

  it('waits for discovery, then admits a route whose operations are enabled', async () => {
    fetchReleaseDiscovery.mockResolvedValue(profile(SUBJECTS));
    await mount('/admin/subjects');
    expect(screen.queryByTestId('page')).toBeNull();
    expect(await screen.findByTestId('page')).toBeInTheDocument();
    expect(screen.queryByTestId('release-not-available')).toBeNull();
  });

  it('denies a deep link to a route the release does not admit, inside the shell, with a way out', async () => {
    fetchReleaseDiscovery.mockResolvedValue(profile(USERS));
    await mount('/admin/subjects');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      "This page isn't available in this release",
    );
    expect(screen.queryByTestId('page')).toBeNull();
    expect(screen.queryByTestId('redirected')).toBeNull();
    expect(screen.getByTestId('shell')).toContainElement(screen.getByTestId('release-not-available'));
    expect(await screen.findByRole('link', { name: 'Go to an available page' })).toHaveAttribute(
      'href',
      '/admin/users-roles',
    );
  });

  it('denies a deep link to a route no module declares even when every enabled operation is listed', async () => {
    fetchReleaseDiscovery.mockResolvedValue(profile(SUBJECTS, USERS));
    await mount('/admin/transport');
    expect(await screen.findByTestId('release-not-available')).toBeInTheDocument();
    expect(screen.queryByTestId('page')).toBeNull();
  });

  it('reads a refusal as "nothing available" and keeps the shell and the static pages reachable', async () => {
    fetchReleaseDiscovery.mockResolvedValue({ kind: 'UNAVAILABLE' });
    const { unmount } = await mount('/admin/subjects');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      "BrightPath isn't available in this release yet",
    );
    expect(screen.getByTestId('shell')).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByTestId('page')).toBeNull();
    unmount();

    await mount('/help');
    expect(await screen.findByTestId('page')).toBeInTheDocument();
  });

  it('reads the no-profile state the same way', async () => {
    fetchReleaseDiscovery.mockResolvedValue({ kind: 'NO_PROFILE_SELECTED' });
    await mount('/admin/subjects');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      "BrightPath isn't available in this release yet",
    );
  });

  it('shows a retryable error, never "not available", when discovery cannot be read', async () => {
    fetchReleaseDiscovery.mockRejectedValue(new Error('Network Error'));
    await mount('/admin/subjects');
    const alert = await screen.findByRole('alert', undefined, { timeout: 4000 });
    expect(alert).toHaveTextContent("Unable to check what's available");
    expect(screen.queryByTestId('release-not-available')).toBeNull();
    expect(screen.queryByTestId('page')).toBeNull();

    fetchReleaseDiscovery.mockReset();
    fetchReleaseDiscovery.mockResolvedValue(profile(SUBJECTS));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByTestId('page')).toBeInTheDocument();
  });

  it('turns an open page into "not available" when a later call is refused (stale capability)', async () => {
    fetchReleaseDiscovery.mockResolvedValue(profile(SUBJECTS));
    await mount('/admin/subjects');
    expect(await screen.findByTestId('page')).toBeInTheDocument();

    fetchReleaseDiscovery.mockResolvedValue({ kind: 'UNAVAILABLE' });
    const { dispatchReleaseRefusal } = await import('@/lib/release/release-refusal');
    act(() => dispatchReleaseRefusal());
    expect(await screen.findByTestId('release-not-available')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByTestId('page')).toBeNull());
  });

  it('still applies the role check: a route the release admits but the role does not own is a redirect', async () => {
    auth.roles = [{ role: 'teacher' }];
    fetchReleaseDiscovery.mockResolvedValue(profile(SUBJECTS));
    await mount('/admin/subjects');
    expect(await screen.findByTestId('redirected')).toBeInTheDocument();
    expect(screen.queryByTestId('release-not-available')).toBeNull();
    expect(screen.queryByTestId('page')).toBeNull();
  });
});

describe('with profile-driven navigation off', () => {
  it('never asks the server and never shows a release state', async () => {
    fetchReleaseDiscovery.mockResolvedValue({ kind: 'UNAVAILABLE' });
    await mount('/admin/subjects');
    expect(await screen.findByTestId('page')).toBeInTheDocument();
    expect(screen.queryByTestId('release-not-available')).toBeNull();
    expect(fetchReleaseDiscovery).not.toHaveBeenCalled();
  });
});
