/**
 * Feature 19 AC-SCREENS-J080-3: the routed invoice report screen.
 *
 * The route objects come from the real route table, so the real route guard,
 * capability projection and lazy page decide what renders. Only the session,
 * the HTTP boundary, the page chrome and the print dialog are stood in for.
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

const ROUTE = '/finance/invoices/:invoiceId/report';
const URL = '/finance/invoices/i1/pdf-data';
const WAIT = { timeout: 30_000 };

const invoice = {
  id: 'i1', invoice_number: 'INV-7', status: 'partial', currency: 'KES',
  issue_date: '2026-12-01T00:00:00.000Z', due_date: '2026-12-31T00:00:00.000Z',
  subtotal: '1500', discount_amount: '0', total_amount: '1500', amount_paid: '250.5', balance: '1249.5',
  students: { id: 's1', first_name: 'Ama', last_name: 'Mensah', admission_number: 'ADM-4', profiles: null },
  invoiceItems: [{ id: 'n1', description: 'Tuition term 3', quantity: 1, unit_price: '1500', amount: '1500' }],
};

const payment = {
  id: 'p1', status: 'completed', amount: '250.5', currency: 'KES', receipt_number: 'RCT-9',
  payment_method: 'cash', payment_date: '2026-12-05T00:00:00.000Z',
  invoices: { id: 'i1', invoice_number: 'INV-7' },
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
    if (url === '/finance/payments/p1') return Promise.resolve({ data: payment });
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

const failure = (status: number) =>
  Promise.reject(Object.assign(new Error('refused'), { isAxiosError: true, response: { status, data: {} } }));

function open(entry: string) {
  const route = financeRoutes.find((candidate) => candidate.path === ROUTE);
  if (!route) throw new Error(`route ${ROUTE} is not in the finance route table`);
  const payments = financeRoutes.filter((candidate) => candidate.path === '/finance/payments/:paymentId');
  const router = createMemoryRouter([route, ...payments, { path: '*', element: <p>home redirect</p> }], {
    initialEntries: [entry],
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
}

const openReport = () => open('/finance/invoices/i1/report');
const reads = () => transport.get.mock.calls.filter(([url]) => url !== '/me/capabilities').map(([url]) => url);
const printButton = () => screen.queryByRole('button', { name: /print/i });

describe('AC-SCREENS-J080-3 invoice report screen', () => {
  let user = 0;
  beforeEach(() => {
    transport.get.mockReset();
    transport.post.mockReset();
    session.userId = `clerk-${++user}`;
  });

  it('opens for a BP-STATEMENT-VIEW-001 holder, shows the invoice data and prints it', async () => {
    serve(['BP-STATEMENT-VIEW-001'], () => Promise.resolve({ data: invoice }));
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    openReport();

    expect(await screen.findByText('INV-7', {}, WAIT)).toBeInTheDocument();
    expect(screen.getByText('Ama Mensah (ADM-4)')).toBeInTheDocument();
    expect(screen.getByText('2026-12-01')).toBeInTheDocument();
    expect(screen.getByText('2026-12-31')).toBeInTheDocument();
    expect(screen.getByTestId('invoice-status')).toHaveTextContent(/partial/i);
    expect(screen.getByRole('table')).toHaveTextContent('Tuition term 3');
    expect(screen.getByRole('table')).toHaveTextContent('KES 1,500.00');
    expect(screen.getByText('KES 250.50')).toBeInTheDocument();
    expect(screen.getByText('KES 1,249.50')).toBeInTheDocument();
    expect(reads()).toEqual([URL]);

    await userEvent.setup().click(screen.getByRole('button', { name: /print/i }));
    expect(print).toHaveBeenCalledTimes(1);
    expect(transport.post).not.toHaveBeenCalled();
  }, 90_000);

  it('is not offered to a grant-only person without the capability', async () => {
    serve(['BP-FIN-VIEW-001'], () => Promise.resolve({ data: invoice }));
    openReport();

    expect(await screen.findByText('home redirect', {}, WAIT)).toBeInTheDocument();
    expect(reads()).toEqual([]);
  }, 90_000);

  it('shows a failed read as a load failure with a retry, no amount and no print', async () => {
    let down = true;
    serve(['BP-STATEMENT-VIEW-001'], () => (down ? failure(503) : Promise.resolve({ data: invoice })));
    openReport();

    expect(await screen.findByRole('alert', {}, WAIT)).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/KES/)).not.toBeInTheDocument();
    expect(printButton()).not.toBeInTheDocument();

    down = false;
    await userEvent.setup().click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('INV-7', {}, WAIT)).toBeInTheDocument();
  }, 90_000);

  it('says an empty answer is an invoice not found', async () => {
    // FinanceInvoiceOpsService.getPdfData returns null for an invoice outside
    // the caller's scope, which arrives as an empty body.
    serve(['BP-STATEMENT-VIEW-001'], () => Promise.resolve({ data: '' }));
    openReport();

    expect(await screen.findByRole('alert', {}, WAIT)).toHaveTextContent(/invoice not found/i);
    expect(printButton()).not.toBeInTheDocument();
  }, 90_000);

  it('is linked from the staff payment screen of a payment on that invoice', async () => {
    serve(['BP-STATEMENT-VIEW-001'], () => Promise.resolve({ data: invoice }));
    open('/finance/payments/p1');

    const link = await screen.findByRole('link', { name: /invoice INV-7/i }, WAIT);
    await userEvent.setup().click(link);
    expect(await screen.findByText('Ama Mensah (ADM-4)', {}, WAIT)).toBeInTheDocument();
  }, 90_000);
});
