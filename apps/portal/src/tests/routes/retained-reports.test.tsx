import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { AppHeader } from '@/components/layout/AppHeader';
import { sharedRoutes } from '@/routes/shared.routes';
import { portalRouteInBuild } from '@/routes/release-profile-routes';
import { isUniversalAuthenticatedRoute } from '@/hooks/useCapabilities/capability-route-policy';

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
    profile: {
      id: 'person-1',
      tenant_id: '00000000-0000-4000-8000-000000000001',
      full_name: 'Amani Otieno',
    },
    roles: person.roles,
    isLoading: false,
    signOut: person.signOut,
    hasRole: (role: string) => person.roles.some((held) => held.role === role),
    hasAnyRole: () => false,
  }),
}));
vi.mock('@/lib/api/notifications', () => ({ fetchUnreadCount: vi.fn(async () => 0) }));
vi.mock('@/components/NotificationsPanel', () => ({ NotificationsPanel: () => null }));
vi.mock('@/components/localization/LanguageSelector', () => ({ LanguageSelector: () => null }));
vi.mock('@/components/accessibility/AccessibilityMenu', () => ({ AccessibilityMenu: () => null }));
vi.mock('@/components/pwa/OfflineIndicator', () => ({ OfflineIndicator: () => null }));
vi.mock('@/routes/route-helpers', async () => ({
  RoleBasedLayout: (await import('react-router-dom')).Outlet,
  rbacRoute: () => ({}),
  createRBACRoute: () => null,
}));
const route = '/retained-reports';
const api = '/sync/retained-reports';
const id = '00000000-0000-4000-8000-000000000001';
const row = { id, report_kind: 'finance.export', as_of_observed_at: '2026-01-01T00:00:00Z' };
function Body() {
  return useRoutes([
    { path: '/', element: <AppHeader /> },
    ...sharedRoutes.filter((r) => r.path === route),
  ]);
}
async function open() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Body />
      </MemoryRouter>
    </QueryClientProvider>
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Open account menu' }));
  await userEvent.click(await screen.findByText('Retained reports'));
}
beforeEach(() => {
  http.get.mockReset();
});
it('AC1 picks from the menu and opens a snapshot without typing an identifier', async () => {
  http.get
    .mockResolvedValueOnce({ data: { items: [row], nextCursor: id } })
    .mockResolvedValueOnce({ data: { items: [row], nextCursor: null } })
    .mockResolvedValueOnce({
      data: {
        reportId: id,
        reportKind: row.report_kind,
        asOfIdentity: 'Balance',
        asOfObservedAt: row.as_of_observed_at,
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        readAuthority: 'NOT_RENEWED',
        currentDataImplied: false,
      },
    });
  expect(isUniversalAuthenticatedRoute(route)).toBe(true);
  await open();
  expect(screen.queryByRole('textbox')).toBeNull();
  await userEvent.click(await screen.findByRole('button', { name: 'Next page' }));
  await userEvent.click(await screen.findByRole('button', { name: /Finance export/ }));
  expect(await screen.findByText('Balance')).toBeInTheDocument();
  expect(screen.getByText(/not current/i)).toBeInTheDocument();
  expect(screen.getByText(/Expires/)).toBeInTheDocument();
  expect(http.get.mock.calls).toEqual([[api], [api, { params: { cursor: id } }], [`${api}/${id}`]]);
  expect(portalRouteInBuild(route, 'production')).toBe(false);
});
it('AC1 handles empty pages and retry after failure', async () => {
  http.get
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce({ data: { items: [], nextCursor: null } });
  await open();
  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findByText(/No retained reports/)).toBeInTheDocument();
});
it('AC2 clears the picker on refusal', async () => {
  http.get
    .mockResolvedValueOnce({ data: { items: [row], nextCursor: null } })
    .mockRejectedValueOnce({ response: { status: 403 } });
  await open();
  await userEvent.click(await screen.findByRole('button', { name: /Finance export/ }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/access/i);
  expect(screen.queryByText(/Finance export/)).toBeNull();
});
it('AC2 keeps a report for offline reading and says when the school has no rule', async () => {
  http.get.mockResolvedValue({ data: { items: [row], exports: [{ id, as_of: row.as_of_observed_at }], nextCursor: null } });
  http.post.mockRejectedValueOnce({ response: { status: 404 } });
  await open();
  await userEvent.selectOptions(await screen.findByLabelText('Export to keep'), id);
  await userEvent.click(await screen.findByRole('button', { name: 'Keep for offline reading' }));
  expect(await screen.findByText(/no published retention rule/)).toBeInTheDocument();
  const [url, body, config] = http.post.mock.calls[0];
  expect(url).toBe(api);
  expect(body).toMatchObject({ report_kind: 'finance.export', as_of_identity: id });
  expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
});
it('AC2 confirms a successful keep', async () => {
  http.get.mockResolvedValue({ data: { items: [row], exports: [{ id, as_of: row.as_of_observed_at }], nextCursor: null } });
  http.post.mockResolvedValueOnce({ data: { reportId: id } });
  await open();
  await userEvent.selectOptions(await screen.findByLabelText('Export to keep'), id);
  await userEvent.click(await screen.findByRole('button', { name: 'Keep for offline reading' }));
  expect(await screen.findByText(/kept for offline reading/)).toBeInTheDocument();
});
