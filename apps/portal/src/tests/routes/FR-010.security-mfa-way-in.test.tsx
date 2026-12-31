/**
 * Feature 42 FR-010.a: every signed-in person reaches two-step sign-in from the
 * header account menu and from the command palette. The real header, palette,
 * root route guard and MFA settings page; only the signed-in user, the header's
 * unrelated widgets and the transport are stubbed.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const person = vi.hoisted(() => ({ roles: [] as { role: string }[], signOut: vi.fn() }));
const http = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  interceptors: { response: { use: () => 0 } },
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));
vi.mock('@/lib/backend-api', () => ({ backendApi: http }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: '00000000-0000-4000-8000-000000000001', full_name: 'Amani Otieno' },
    roles: person.roles,
    isLoading: false,
    signOut: person.signOut,
    hasRole: (role: string) => person.roles.some((held) => held.role === role),
    hasAnyRole: () => false,
  }),
}));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false, error: null, refetch: vi.fn(), shouldRedirect: false, redirectPath: null,
  }),
}));
vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn(async () => ({ must_change_password: false })),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/api/notifications', () => ({ fetchUnreadCount: vi.fn(async () => 0) }));
vi.mock('@/components/NotificationsPanel', () => ({ NotificationsPanel: () => null }));
vi.mock('@/components/localization/LanguageSelector', () => ({ LanguageSelector: () => null }));
vi.mock('@/components/accessibility/AccessibilityMenu', () => ({ AccessibilityMenu: () => null }));
vi.mock('@/components/pwa/OfflineIndicator', () => ({ OfflineIndicator: () => null }));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AppHeader } from '@/components/layout/AppHeader';
import { CommandMenu } from '@/components/navigation/CommandMenu';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import MFASettingsPage from '@/pages/security/MFASettingsPage';

const MFA = '/security/mfa';

function Shell() {
  return (<><AppHeader /><Outlet /></>);
}

function app() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <CommandMenu />
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route element={<Shell />}>
              <Route path="/dashboard" element={<p>start page</p>} />
              {/* As in shared.routes.tsx: a universal route, with no role gate of its own. */}
              <Route path={MFA} element={<MFASettingsPage />} />
            </Route>
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const openAccountMenu = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Open account menu' }));
};
const replaceFlow = async () => {
  expect(await screen.findByRole('heading', { level: 1, name: 'Two-step sign-in' })).toBeInTheDocument();
  expect(screen.getByText(/^Replace an authenticator app\./)).toBeInTheDocument();
};

beforeEach(() => {
  __resetProjectionStoreForTests();
  person.roles = [];
  http.get.mockReset().mockImplementation(async (url: string) => {
    if (url !== '/me/capabilities') throw new Error(`unexpected ${url}`);
    return {
      data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal', items: [],
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      },
    };
  });
});
afterEach(() => { vi.unstubAllEnvs(); });

describe('FR-010.a the way in to two-step sign-in', () => {
  it.each([
    ['with no role label and no grant', [] as string[]],
    ['with a teacher label', ['teacher']],
  ])('a person %s follows Security in the header menu to the replace flow', async (_name, roles) => {
    person.roles = roles.map((role) => ({ role }));
    app();
    await openAccountMenu();
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Security' }));
    await replaceFlow();
  });

  it('the command palette leads there too', async () => {
    app();
    await screen.findByText('start page');
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
    await userEvent.click(await screen.findByText('Security'));
    await replaceFlow();
  });

  it('the header menu still signs the person out', async () => {
    person.signOut.mockResolvedValue(undefined);
    app();
    await openAccountMenu();
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign Out' }));
    expect(person.signOut).toHaveBeenCalledTimes(1);
  });

  it('a build that does not serve the page offers it in neither place', async () => {
    vi.stubEnv('MODE', 'production');
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient()}>
          <AppHeader />
          <CommandMenu />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    await openAccountMenu();
    expect(await screen.findByRole('menuitem', { name: 'Sign Out' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Security' })).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByText('Security')).not.toBeInTheDocument();
  });
});
