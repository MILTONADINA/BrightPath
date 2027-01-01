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
const route = '/retention-rules';
const api = '/sync/retention-rules';
const liveRule = {
  id: '00000000-0000-4000-8000-000000000001',
  version: 1,
  state: 'live',
  period_days: 7,
  lawful_basis: 'LEGAL_OBLIGATION',
  basis_reason: 'Statutory retention of finance exports',
};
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
    </QueryClientProvider>,
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Open account menu' }));
  await userEvent.click(await screen.findByText('Retention rule'));
}
beforeEach(() => {
  http.get.mockReset();
  http.post.mockReset();
});
it('AC1 reaches the rule screen from the menu with no role label', async () => {
  http.get.mockResolvedValue({ data: { live: liveRule, versions: [liveRule] } });
  expect(isUniversalAuthenticatedRoute(route)).toBe(true);
  await open();
  expect(await screen.findByText(/Version 1: 7 days/)).toBeInTheDocument();
  expect(portalRouteInBuild(route, 'production')).toBe(false);
});
it('AC2 drafts a rule with one intent id and says who publishes it', async () => {
  http.get.mockResolvedValue({ data: { live: null, versions: [] } });
  http.post.mockResolvedValueOnce({
    data: { id: '00000000-0000-4000-8000-000000000001', version: 1, state: 'draft', period_days: 7, lawful_basis: 'LEGAL_OBLIGATION', basis_reason: 'x' },
  });
  await open();
  await userEvent.type(await screen.findByLabelText('Short reason'), 'Statutory retention');
  await userEvent.click(await screen.findByRole('button', { name: 'Draft the rule' }));
  expect(await screen.findByText(/A different person must publish it/)).toBeInTheDocument();
  const [url, body, config] = http.post.mock.calls[0];
  expect(url).toBe(`${api}/draft`);
  expect(body).toMatchObject({
    period_days: 7,
    lawful_basis: 'LEGAL_OBLIGATION',
    basis_reason: 'Statutory retention',
  });
  expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
});
it('AC2 says honestly when the school has no published rule', async () => {
  http.get.mockResolvedValue({ data: { live: null, versions: [] } });
  await open();
  expect(await screen.findByText(/no published retention rule yet/)).toBeInTheDocument();
});
it('AC2 sends the same intent id after a lost answer and a new one after success', async () => {
  http.get.mockResolvedValue({ data: { live: null, versions: [] } });
  http.post.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ data: {} });
  await open();
  const draft = async () => {
    await userEvent.clear(await screen.findByLabelText('Short reason'));
    await userEvent.type(screen.getByLabelText('Short reason'), 'Audit');
    await userEvent.click(screen.getByRole('button', { name: 'Draft the rule' }));
  };
  await draft();
  expect(await screen.findByText(/Check your connection/)).toBeInTheDocument();
  await draft();
  expect(await screen.findByText(/Draft saved/)).toBeInTheDocument();
  await draft();
  await vi.waitFor(() => expect(http.post).toHaveBeenCalledTimes(3));
  const ids = http.post.mock.calls.map((call) => call[1].intent_id);
  expect(ids[0]).toBe(ids[1]);
  expect(ids[2]).not.toBe(ids[1]);
});
it('AC2 ends the version on the screen, with a reason', async () => {
  http.get.mockResolvedValue({ data: { live: liveRule, versions: [liveRule] } });
  http.post.mockResolvedValue({ data: {} });
  await open();
  const end = await screen.findByRole('button', { name: 'End the published rule' });
  expect(end).toBeDisabled();
  await userEvent.type(screen.getByLabelText('Reason for ending'), 'Counsel');
  await userEvent.click(end);
  expect(await screen.findByText(/Rule ended/)).toBeInTheDocument();
  expect(http.post.mock.calls[0][0]).toBe(`${api}/terminate`);
  expect(http.post.mock.calls[0][1]).toMatchObject({ reason: 'Counsel', reviewed_version: 1 });
});
it('AC3 never offers an older draft or a self-authored draft', async () => {
  const older = { ...liveRule, state: 'draft', drafted_by: 'other' };
  const newest = { ...older, version: 2, drafted_by: 'person-1' };
  http.get.mockResolvedValue({ data: { live: null, versions: [newest, older] } });
  await open();
  expect(await screen.findByText(/2 versions on record/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Publish version/ })).toBeNull();
});
it('AC3 clears publication when the refresh fails', async () => {
  const draft = { ...liveRule, state: 'draft', drafted_by: 'other' };
  http.get.mockResolvedValueOnce({ data: { live: null, versions: [draft] } })
    .mockRejectedValueOnce({ response: { status: 403 } });
  http.post.mockResolvedValue({ data: {} });
  await open();
  await userEvent.click(await screen.findByRole('button', { name: 'Publish version 1' }));
  expect(await screen.findByText(/Access denied/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Publish version/ })).toBeNull();
  expect(http.post.mock.calls[0][1]).toMatchObject({ rule_id: draft.id, reviewed_version: 1 });
});
