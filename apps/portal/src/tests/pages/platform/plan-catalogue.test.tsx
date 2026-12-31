/**
 * Feature 93 PLC-2, PLC-3 (J111 to J114): the operator's plan catalogue screen
 * behind the real route guards, menu binding, API client and projection store.
 * Only the signed-in person, the page shell and the transport are stubbed.
 */
import { webcrypto } from 'node:crypto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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
    user: { id: 'operator-1' }, profile: { id: 'operator-1', tenant_id: null }, roles: [], isLoading: false,
    hasRole: () => false, hasAnyRole: () => false,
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
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn(async () => undefined) }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: true }) }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import PlanCataloguePage from '@/pages/platform/plan-catalogue/PlanCataloguePage';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import { emittable } from '@/tests/support/capability-stand-in';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';

const PAGE = '/platform-admin/plan-catalogue';
const LIST_ID = 'platform.plan.catalogue.entry.list';
const BASE = '/platform/plan-catalogue';
const FEATURE = { id: 'f1', is_active: false, key: 'sms_alerts', name: 'SMS alerts', price: '1500.00' };
const page = (items: unknown[], next: string | null = null) => ({
  data: { pagination: 'LIVE_KEYSET', items, next_after: next },
});

let lists: (url: string, params?: { after?: string }) => Promise<unknown>;

function serves(grants: string[]) {
  const ids = emittable(grants);
  expect([...ids].sort()).toEqual([...grants].sort());
  http.get.mockImplementation(async (url: string, config?: { params?: { after?: string } }) => {
    if (url !== '/me/capabilities') return lists(url, config?.params);
    return {
      data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: [...ids].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      },
    };
  });
}

function open() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[PAGE]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path={PAGE} element={<RBACRoute path={PAGE}><PlanCataloguePage /></RBACRoute>} />
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const listCalls = () => http.get.mock.calls.filter(([url]) => url !== '/me/capabilities');

beforeEach(() => {
  vi.stubGlobal('crypto', webcrypto);
  __resetProjectionStoreForTests();
  http.get.mockReset();
  http.post.mockReset();
  http.post.mockResolvedValue({ data: FEATURE });
  lists = async () => page([FEATURE]);
});

describe('plan catalogue screen (PLC-2, PLC-3)', () => {
  it('lists features with their state in words and activates one', async () => {
    serves([LIST_ID]);
    open();
    const row = (await screen.findByText('SMS alerts')).closest('li') as HTMLElement;
    expect(within(row).getByText('Inactive')).toBeInTheDocument();
    expect(listCalls()[0][0]).toBe(`${BASE}/features`);
    fireEvent.click(within(row).getByRole('button', { name: 'Activate SMS alerts' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith(`${BASE}/features/f1/activate`));
  });

  it('retires an active entry and pages with the server cursor', async () => {
    serves([LIST_ID]);
    lists = async (_url, params) =>
      params?.after
        ? page([{ ...FEATURE, id: 'f2', name: 'Second' }])
        : page([{ ...FEATURE, is_active: true }], 'f1');
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Second')).toBeInTheDocument();
    expect(listCalls()[1][1]).toEqual({ params: { limit: 25, after: 'f1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Retire SMS alerts' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith(`${BASE}/features/f1/retire`));
  });

  it('creates a feature without a typed id and retries an unconfirmed one as the same intent', async () => {
    serves([LIST_ID]);
    open();
    await screen.findByText('SMS alerts');
    expect(screen.queryByLabelText(/\bid\b/i)).not.toBeInTheDocument();
    type(/^Key/, 'sms_alerts');
    type(/^Name/, 'SMS alerts');
    type(/^Base price/, '1500.00');
    http.post.mockRejectedValueOnce(new Error('Network Error'));
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('could not confirm');
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(2));
    const [first, second] = http.post.mock.calls;
    expect(first[0]).toBe(`${BASE}/features`);
    expect(first[1]).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/), key: 'sms_alerts', name: 'SMS alerts', base_price: '1500.00',
    });
    expect(second[1]).toEqual(first[1]);
  });

  it.each([
    ['Parameters', 'parameters', [[/^Key/, 'students'], [/^Name/, 'Students'], [/^From/, '1'], [/^To/, '100'], [/^Price per unit/, '8.50']],
      { key: 'students', name: 'Students', pricing_tiers: [{ min: 1, max: 100, price_per_unit: '8.50' }] }],
    ['Add-ons', 'addons', [[/^Key/, 'transport'], [/^Name/, 'Transport'], [/^Price/, '250.00']],
      { key: 'transport', name: 'Transport', price: '250.00' }],
    ['Pricing rules', 'pricing-rules', [[/^Discount percent/, '10']],
      { rule_type: 'annual_prepay', config: { discount_pct: 10 } }],
  ] as const)('creates on the %s tab', async (tab, kind, fields, body) => {
    serves([LIST_ID]);
    lists = async () => page([]);
    open();
    fireEvent.click(await screen.findByRole('tab', { name: tab }));
    await waitFor(() => expect(listCalls().map(([url]) => url)).toContain(`${BASE}/${kind}`));
    for (const [label, value] of fields) type(label, value);
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith(`${BASE}/${kind}`, { id: expect.any(String), ...body }));
  });

  it('shows a failed read as a failure with a retry, never as an empty list', async () => {
    serves([LIST_ID]);
    lists = async () => { throw new Error('Network Error'); };
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('No entries yet.')).not.toBeInTheDocument();
    lists = async () => page([]);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No entries yet.')).toBeInTheDocument();
  });

  it('says so when the release does not hold the operation', async () => {
    serves([LIST_ID]);
    lists = async () => {
      throw { response: { status: 403, data: { error: { code: 'RELEASE.OPERATION.DISABLED' } } } };
    };
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent("This is not available in your school's release.");
  });

  it('opens for nobody without the admitted operation, and offers no menu entry', async () => {
    serves([]);
    open();
    expect(await screen.findByText('elsewhere')).toBeInTheDocument();
    expect(listCalls()).toHaveLength(0);
  });

  it('offers the menu entry only where the route is admitted', () => {
    const added: string[] = [];
    addBoundScreenNavItems((item) => added.push(item.href), (route) => route === PAGE);
    expect(added).toEqual([PAGE]);
  });
});
