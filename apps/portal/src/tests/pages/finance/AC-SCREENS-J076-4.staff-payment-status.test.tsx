/**
 * Feature 19 AC-SCREENS-J076-4: the routed staff payment-status screen.
 *
 * The route object comes from the real route table, so the real route guard,
 * capability projection and lazy page decide what renders. Only the session,
 * the HTTP boundary and the page chrome are stood in for.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Outlet, RouterProvider, createMemoryRouter } from 'react-router-dom';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const session = vi.hoisted(() => ({ userId: '' }));

vi.mock('@/lib/backend-api', () => ({ backendApi: transport }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: transport }));
vi.mock('@/contexts/AuthContext', () => ({
  // A grant-only principal: no role label, so only the capability projection
  // can open the page.
  useAuth: () => ({
    user: { id: session.userId },
    profile: { id: session.userId, tenant_id: 't1' },
    roles: [],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: vi.fn(() => true) }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn() }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));

import { financeRoutes } from '@/routes/finance.routes';

const ROUTE = '/finance/payments/:paymentId';
const URL = '/finance/payments/p1';
const WAIT = { timeout: 30_000 };

const payment = {
  id: 'p1', status: 'completed', amount: '1234.5', currency: 'KES',
  receipt_number: 'RCT-9', payment_method: 'cash', payment_date: '2026-12-05T00:00:00.000Z',
};

function serve(admitted: string[], read: () => Promise<unknown>) {
  transport.get.mockImplementation((url: string) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({ data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: admitted.map((operation_id) => ({ operation_id, release_state: 'ADMITTED' })),
        meta: { has_more: false, complete: true, next_cursor: null },
      } });
    }
    if (url === URL) return read();
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

const failure = (status: number) =>
  Promise.reject(Object.assign(new Error('refused'), { isAxiosError: true, response: { status, data: {} } }));

function openRoutedPage() {
  const route = financeRoutes.find((candidate) => candidate.path === ROUTE);
  if (!route) throw new Error(`route ${ROUTE} is not in the finance route table`);
  const router = createMemoryRouter([route, { path: '*', element: <p>home redirect</p> }], {
    initialEntries: ['/finance/payments/p1'],
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
}

const reads = () => transport.get.mock.calls.filter(([url]) => url !== '/me/capabilities').map(([url]) => url);

describe('AC-SCREENS-J076-4 staff payment status screen', () => {
  let user = 0;
  beforeEach(() => {
    transport.get.mockReset();
    transport.post.mockReset();
    session.userId = `clerk-${++user}`;
  });

  it('opens for a BP-STATEMENT-VIEW-001 holder and shows the stored payment', async () => {
    serve(['BP-STATEMENT-VIEW-001'], () => Promise.resolve({ data: payment }));
    openRoutedPage();

    const status = await screen.findByTestId('payment-status', {}, WAIT);
    expect(status).toHaveTextContent(/completed/i);
    expect(status.querySelector('svg')).not.toBeNull();
    expect(screen.getByText('KES 1,234.50')).toBeInTheDocument();
    expect(screen.getByText('RCT-9')).toBeInTheDocument();
    expect(screen.getByText(/cash/i)).toBeInTheDocument();
    expect(screen.getByText('2026-12-05')).toBeInTheDocument();
    expect(reads()).toEqual([URL]);
    expect(transport.post).not.toHaveBeenCalled();
  }, 90_000);

  it('is not offered to a grant-only person without the capability', async () => {
    serve(['BP-FIN-VIEW-001'], () => Promise.resolve({ data: payment }));
    openRoutedPage();

    expect(await screen.findByText('home redirect', {}, WAIT)).toBeInTheDocument();
    expect(reads()).toEqual([]);
  }, 90_000);

  it('shows a failed read as a load failure with a retry and no payment status', async () => {
    let down = true;
    serve(['BP-STATEMENT-VIEW-001'], () => (down ? failure(503) : Promise.resolve({ data: payment })));
    openRoutedPage();

    expect(await screen.findByRole('alert', {}, WAIT)).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByTestId('payment-status')).not.toBeInTheDocument();
    expect(screen.queryByText(/completed|failed|settled/i)).not.toBeInTheDocument();

    down = false;
    await userEvent.setup().click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByTestId('payment-status', {}, WAIT)).toHaveTextContent(/completed/i);
  }, 90_000);

  it('says a missing payment is not found', async () => {
    serve(['BP-STATEMENT-VIEW-001'], () => failure(404));
    openRoutedPage();

    expect(await screen.findByRole('alert', {}, WAIT)).toHaveTextContent(/payment not found/i);
    expect(screen.queryByTestId('payment-status')).not.toBeInTheDocument();
  }, 90_000);
});
