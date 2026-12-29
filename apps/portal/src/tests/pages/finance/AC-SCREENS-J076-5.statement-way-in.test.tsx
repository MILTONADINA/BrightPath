/**
 * Feature 19 AC-SCREENS-J076-5: the way in to the staff payment and invoice
 * report screens, from the statement dialog on /finance/reports.
 *
 * The route objects come from the real route table, so the real route guard,
 * capability projection, pages and dialog decide what renders. Only the
 * session, the HTTP boundary and the page chrome are stood in for.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Outlet, RouterProvider, createMemoryRouter } from 'react-router-dom';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const session = vi.hoisted(() => ({ userId: '', roles: [] as string[] }));

vi.mock('@/lib/backend-api', () => ({ backendApi: transport }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: transport }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: session.userId },
    profile: { id: session.userId, tenant_id: 't1' },
    roles: session.roles.map((role) => ({ role })),
    isLoading: false,
    hasRole: (role: string) => session.roles.includes(role),
    hasAnyRole: (roles: string[]) => roles.some((role) => session.roles.includes(role)),
    getCurrentTenantId: () => 't1',
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: vi.fn(() => true) }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn() }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));

import { financeRoutes } from '@/routes/finance.routes';

const ROUTES = ['/finance/reports', '/finance/payments/:paymentId', '/finance/invoices/:invoiceId/report'];
const WAIT = { timeout: 30_000 };
const STUDENT = '11111111-1111-4111-8111-111111111111';
const INVOICE = '22222222-2222-4222-8222-222222222222';
const PAYMENT = '33333333-3333-4333-8333-333333333333';
const TENANT = '44444444-4444-4444-8444-444444444444';

const statement = {
  invoices: [{
    id: INVOICE, tenant_id: TENANT, student_id: STUDENT, invoice_number: 'INV-7', term_id: null, terms: null,
    total_amount: '100.00', amount_paid: '40.00', currency: 'KES', status: 'partial',
    due_date: '2026-12-01T00:00:00.000Z',
  }],
  payments: [{
    id: PAYMENT, tenant_id: TENANT, student_id: STUDENT, invoice_id: INVOICE, amount: '40.00', currency: 'KES',
    payment_method: 'cash', payment_reference: null, payment_date: '2026-12-05T00:00:00.000Z',
    status: 'completed', invoices: { id: INVOICE, invoice_number: 'INV-7' },
  }],
  summary: {
    totalInvoiced: '100.00', totalPaid: '40.00', totalOutstanding: '60.00', currencies: ['KES'],
    byCurrency: [{ currency: 'KES', totalInvoiced: '100.00', totalPaid: '40.00', totalOutstanding: '60.00' }],
  },
};
const done = { has_more: false, complete: true, next_cursor: null };

function serve(admitted: string[]) {
  transport.get.mockImplementation((url: string) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({ data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: admitted.map((operation_id) => ({ operation_id, release_state: 'ADMITTED' })),
        meta: done,
      } });
    }
    if (url === '/finance/students/list-for-statements') {
      return Promise.resolve({ data: [{
        id: STUDENT, admission_number: 'A-1', profiles: { full_name: 'Test Learner', email: '', school_id: 's1' },
      }], meta: done });
    }
    if (url === `/finance/students/${STUDENT}/statement`) {
      return Promise.resolve({ data: statement, meta: { invoiceCount: 1, paymentCount: 1, complete: true } });
    }
    if (url === `/finance/payments/${PAYMENT}`) {
      return Promise.resolve({ data: { ...statement.payments[0], receipt_number: 'RCT-9' } });
    }
    return Promise.reject(Object.assign(new Error(`unserved GET ${url}`), { isAxiosError: true, response: { status: 403, data: {} } }));
  });
}

async function openStatement() {
  const routes = ROUTES.map((path) => {
    const route = financeRoutes.find((candidate) => candidate.path === path);
    if (!route) throw new Error(`route ${path} is not in the finance route table`);
    return route;
  });
  const router = createMemoryRouter([...routes, { path: '*', element: <p>home redirect</p> }], {
    initialEntries: ['/finance/reports'],
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  const actor = userEvent.setup();
  await actor.click(await screen.findByRole('button', { name: /generate statement/i }, WAIT));
  await actor.click(await screen.findByRole('combobox', { name: /select student/i }, WAIT));
  await actor.click(await screen.findByRole('option', { name: /test learner/i }, WAIT));
  await screen.findByText('Account Summary', {}, WAIT);
  return { actor, router };
}

describe('AC-SCREENS-J076-5 way in from the statement', () => {
  let user = 0;
  beforeEach(() => {
    transport.get.mockReset();
    session.userId = `way-in-${++user}`;
    session.roles = [];
  });

  it('takes a grant-only holder from the statement to the payment and its invoice report link', async () => {
    serve(['BP-STATEMENT-VIEW-001']);
    const { actor, router } = await openStatement();

    expect(await screen.findByRole('link', { name: /invoice INV-7/i }, WAIT))
      .toHaveAttribute('href', `/finance/invoices/${INVOICE}/report`);
    await actor.click(screen.getByRole('link', { name: /payment .*KES 40\.00/i }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/finance/payments/${PAYMENT}`), WAIT);
    expect(await screen.findByTestId('payment-status', {}, WAIT)).toHaveTextContent(/completed/i);
  }, 90_000);

  it('offers no record link to a person the projection does not give the capability', async () => {
    // A role label opens the reports page; the statement answers here so that
    // only the screen's own capability check can hide the links.
    session.roles = ['admin'];
    serve([]);
    await openStatement();

    expect(screen.queryByRole('link', { name: /invoice INV-7/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /payment .*KES/i })).not.toBeInTheDocument();
  }, 90_000);

  it('offers no link to a screen a release build does not serve', async () => {
    serve(['BP-STATEMENT-VIEW-001']);
    vi.stubEnv('MODE', 'production');
    try {
      await openStatement();

      expect(screen.queryByRole('link', { name: /invoice INV-7/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /payment .*KES/i })).not.toBeInTheDocument();
    } finally {
      vi.unstubAllEnvs();
    }
  }, 90_000);
});
