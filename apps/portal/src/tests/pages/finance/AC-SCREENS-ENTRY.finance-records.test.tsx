/**
 * Feature 19 AC-SCREENS-ENTRY-3..5: the way in to the staff payment status and
 * invoice report screens.
 *
 * The real finance route table and the real sidebar decide what renders, so the
 * real route guard, navigation bindings, capability projection and lazy pages
 * are all in the path. Only the session, the HTTP boundary and the rest of the
 * page chrome are stood in for.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Outlet, RouterProvider, createMemoryRouter } from 'react-router-dom';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const session = vi.hoisted(() => ({ userId: '', roles: [] as { role: string }[] }));

vi.mock('@/lib/backend-api', () => ({ backendApi: transport }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: transport }));
vi.mock('@/contexts/AuthContext', () => {
  // Grant-only unless a case sets a label: with no role label, only the
  // capability projection can show the entry or open a page.
  return {
    useAuth: () => ({
      user: { id: session.userId },
      profile: { id: session.userId, tenant_id: 't1' },
      roles: session.roles,
      isLoading: false,
      hasRole: () => false,
      hasAnyRole: () => false,
    }),
  };
});
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: vi.fn(() => true) }) }));
vi.mock('@/hooks/useMobile', () => ({ useIsMobile: () => false }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn() }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/components/layout/RoleBasedLayout', async () => {
  const { AppSidebar } = await import('@/components/layout/AppSidebar');
  return { RoleBasedLayout: () => (<><AppSidebar /><Outlet /></>) };
});

import { AppSidebar } from '@/components/layout/AppSidebar';
import { financeRoutes } from '@/routes/finance.routes';

const WAIT = { timeout: 30_000 };
const SLOW = 120_000;
const LIST = '/finance/students/list-for-statements';

const ID = {
  tenant: '11111111-1111-4111-8111-111111111111',
  first: '22222222-2222-4222-8222-222222222222',
  second: '33333333-3333-4333-8333-333333333333',
  invoice: '44444444-4444-4444-8444-444444444444',
  payment: '55555555-5555-4555-8555-555555555555',
};
const STATEMENT = `/finance/students/${ID.first}/statement`;
const PAYMENT = `/finance/payments/${ID.payment}`;

const learnerRow = (id: string, name: string, admission: string) => ({
  id,
  admission_number: admission,
  profiles: { full_name: name, email: '', school_id: null },
});

const listPage = (rows: unknown[], nextCursor: string | null) => ({
  data: { data: rows, meta: { total: 2, limit: 50, hasMore: nextCursor !== null, nextCursor } },
});

const statement = {
  data: {
    data: {
      invoices: [{
        id: ID.invoice, tenant_id: ID.tenant, student_id: ID.first, invoice_number: 'INV-7',
        term_id: null, terms: null, total_amount: '1500.50', amount_paid: '100.00',
        currency: 'KES', status: 'partial', due_date: '2026-12-31T00:00:00.000Z',
      }],
      payments: [{
        id: ID.payment, tenant_id: ID.tenant, student_id: ID.first, invoice_id: ID.invoice,
        amount: '100.00', currency: 'KES', payment_method: 'cash', payment_reference: 'RCT-9',
        payment_date: '2026-12-05T00:00:00.000Z', status: 'completed',
        invoices: { id: ID.invoice, invoice_number: 'INV-7' },
      }],
      summary: {
        totalInvoiced: '1500.50', totalPaid: '100.00', totalOutstanding: '1400.50',
        currencies: ['KES'],
        byCurrency: [{ currency: 'KES', totalInvoiced: '1500.50', totalPaid: '100.00', totalOutstanding: '1400.50' }],
      },
    },
    meta: { invoiceCount: 1, paymentCount: 1, complete: true },
  },
};

const failure = (status: number, code?: string) =>
  Promise.reject(Object.assign(new Error('refused'), {
    isAxiosError: true,
    response: { status, data: code ? { error: { code } } : {} },
  }));

type Handler = (after: string | undefined) => Promise<unknown>;

function serve(admitted: string[], reads: Record<string, Handler>) {
  transport.get.mockImplementation((url: string, config?: { params?: { after?: string } }) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({ data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: admitted.map((operation_id) => ({ operation_id, release_state: 'ADMITTED' })),
        meta: { has_more: false, complete: true, next_cursor: null },
      } });
    }
    const handler = reads[url];
    return handler ? handler(config?.params?.after) : Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

const oneLearner: Handler = () =>
  Promise.resolve(listPage([learnerRow(ID.first, 'Amina Otieno', 'ADM-1')], null));

function open(path: string) {
  const router = createMemoryRouter(
    [{ path: '/start', element: <AppSidebar /> }, ...financeRoutes, { path: '*', element: <p>home redirect</p> }],
    { initialEntries: [path] },
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
}

const reads = () => transport.get.mock.calls.filter(([url]) => url !== '/me/capabilities').map(([url]) => url);

let clerk = 0;
beforeEach(() => {
  transport.get.mockReset();
  transport.post.mockReset();
  session.userId = `clerk-${++clerk}`;
  session.roles = [];
});

describe('AC-SCREENS-ENTRY-3 sidebar entry', () => {
  it('leads a BP-STATEMENT-VIEW-001 holder to a learner, then to the payment status', async () => {
    serve(['BP-STATEMENT-VIEW-001'], {
      [LIST]: oneLearner,
      [STATEMENT]: () => Promise.resolve(statement),
      [PAYMENT]: () => Promise.resolve({ data: {
        id: ID.payment, status: 'completed', amount: '100.00', currency: 'KES', receipt_number: 'RCT-9',
        payment_method: 'cash', payment_date: '2026-12-05T00:00:00.000Z',
      } }),
    });
    open('/start');
    const user = userEvent.setup();

    await user.click(await screen.findByRole('link', { name: 'Finance records' }, WAIT));
    await user.click(await screen.findByRole('link', { name: /Amina Otieno/ }, WAIT));
    await user.click(await screen.findByRole('link', { name: /payment of KES 100\.00/i }, WAIT));

    expect(await screen.findByTestId('payment-status', {}, WAIT)).toHaveTextContent(/completed/i);
    expect(reads()).toEqual([LIST, STATEMENT, PAYMENT]);
    expect(transport.post).not.toHaveBeenCalled();
  }, SLOW);

  it('shows the entry only with the capability', async () => {
    serve(['BP-GRANT-REVOKE-001'], {});
    const without = open('/start');
    // The projection has answered once the entry it does admit is shown.
    expect(await screen.findByRole('link', { name: 'School access' }, WAIT)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Finance records' })).not.toBeInTheDocument();
    without.unmount();

    session.userId = `clerk-${++clerk}`;
    serve(['BP-GRANT-REVOKE-001', 'BP-STATEMENT-VIEW-001'], {});
    open('/start');
    expect(await screen.findByRole('link', { name: 'Finance records' }, WAIT))
      .toHaveAttribute('href', '/finance/records');
  }, SLOW);

  it('hides the entry from a role label alone, even one whose routes hold /finance', async () => {
    session.roles = [{ role: 'admin' }];
    serve(['BP-GRANT-REVOKE-001'], {});
    const without = open('/start');
    expect(await screen.findByRole('link', { name: 'School access' }, WAIT)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Finance records' })).not.toBeInTheDocument();
    without.unmount();

    session.userId = `clerk-${++clerk}`;
    serve(['BP-GRANT-REVOKE-001', 'BP-STATEMENT-VIEW-001'], {});
    open('/start');
    expect(await screen.findByRole('link', { name: 'Finance records' }, WAIT)).toBeInTheDocument();
  }, SLOW);

  it('opens the typed address of the list only with the capability', async () => {
    serve(['BP-GRANT-REVOKE-001'], { [LIST]: oneLearner });
    const without = open('/finance/records');
    expect(await screen.findByText('home redirect', {}, WAIT)).toBeInTheDocument();
    expect(reads()).toEqual([]);
    without.unmount();

    session.userId = `clerk-${++clerk}`;
    serve(['BP-STATEMENT-VIEW-001'], { [LIST]: oneLearner });
    open('/finance/records');
    expect(await screen.findByRole('link', { name: /Amina Otieno/ }, WAIT)).toBeInTheDocument();
  }, SLOW);
});

describe('AC-SCREENS-ENTRY-4 learner list', () => {
  const twoPages: Handler = (after) =>
    Promise.resolve(after
      ? listPage([learnerRow(ID.second, 'Brian Mwale', 'ADM-2')], null)
      : listPage([learnerRow(ID.first, 'Amina Otieno', 'ADM-1')], 'next-1'));

  it('links each learner and follows the cursor while there is a next page', async () => {
    serve(['BP-STATEMENT-VIEW-001'], { [LIST]: twoPages });
    open('/finance/records');

    expect(await screen.findByRole('link', { name: /Amina Otieno/ }, WAIT))
      .toHaveAttribute('href', `/finance/records/${ID.first}`);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Load more learners' }));
    expect(await screen.findByRole('link', { name: /Brian Mwale/ }, WAIT))
      .toHaveAttribute('href', `/finance/records/${ID.second}`);
    expect(screen.getByRole('link', { name: /Amina Otieno/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more learners' })).not.toBeInTheDocument();
  }, SLOW);

  it('shows a failed first read as a failure with a retry, never an empty list', async () => {
    let down = true;
    serve(['BP-STATEMENT-VIEW-001'], { [LIST]: (after) => (down ? failure(503) : oneLearner(after)) });
    open('/finance/records');

    expect(await screen.findByRole('alert', {}, WAIT)).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/no learners/i)).not.toBeInTheDocument();

    down = false;
    await userEvent.setup().click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('link', { name: /Amina Otieno/ }, WAIT)).toBeInTheDocument();
  }, SLOW);

  it('keeps the read learners and says the next page failed, with a retry', async () => {
    let down = true;
    serve(['BP-STATEMENT-VIEW-001'], { [LIST]: (after) => (after && down ? failure(503) : twoPages(after)) });
    open('/finance/records');
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Load more learners' }, WAIT));
    const alert = await screen.findByRole('alert', {}, WAIT);
    expect(alert).toHaveTextContent('Could not load. Try again.');
    expect(screen.getByRole('link', { name: /Amina Otieno/ })).toBeInTheDocument();

    down = false;
    await user.click(within(alert).getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('link', { name: /Brian Mwale/ }, WAIT)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  }, SLOW);

  it('says a release refusal is not available in the release, not a failure or an empty list', async () => {
    serve(['BP-STATEMENT-VIEW-001'], { [LIST]: () => failure(404, 'RELEASE.OPERATION.DISABLED') });
    open('/finance/records');

    expect(await screen.findByRole('alert', {}, WAIT))
      .toHaveTextContent("This is not available in your school's release.");
    expect(screen.queryByText(/no learners|not found/i)).not.toBeInTheDocument();
  }, SLOW);

  it('says there are no learners only when the read answered none', async () => {
    serve(['BP-STATEMENT-VIEW-001'], { [LIST]: () => Promise.resolve(listPage([], null)) });
    open('/finance/records');

    expect(await screen.findByText('No learners in your schools.', {}, WAIT)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  }, SLOW);
});

describe('AC-SCREENS-ENTRY-5 learner finance records', () => {
  it('links every invoice to its report and every payment to its status', async () => {
    serve(['BP-STATEMENT-VIEW-001'], { [STATEMENT]: () => Promise.resolve(statement) });
    open(`/finance/records/${ID.first}`);

    const invoices = await screen.findByRole('table', { name: 'Invoices' }, WAIT);
    expect(within(invoices).getByRole('link', { name: 'INV-7' }))
      .toHaveAttribute('href', `/finance/invoices/${ID.invoice}/report`);
    expect(within(invoices).getByText('KES 1,500.50')).toBeInTheDocument();
    expect(within(invoices).getByText('Status: partial').closest('td')?.querySelector('svg')).not.toBeNull();

    const payments = screen.getByRole('table', { name: 'Payments' });
    expect(within(payments).getByRole('link', { name: /payment of KES 100\.00/i }))
      .toHaveAttribute('href', `/finance/payments/${ID.payment}`);
    expect(within(payments).getByText('Status: completed').closest('td')?.querySelector('svg')).not.toBeNull();
  }, SLOW);

  it('shows a failed read as a failure and no statement at all', async () => {
    let down = true;
    serve(['BP-STATEMENT-VIEW-001'], { [STATEMENT]: () => (down ? failure(503) : Promise.resolve(statement)) });
    open(`/finance/records/${ID.first}`);

    expect(await screen.findByRole('alert', {}, WAIT)).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText(/no invoices|no payments/i)).not.toBeInTheDocument();

    down = false;
    await userEvent.setup().click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('table', { name: 'Invoices' }, WAIT)).toBeInTheDocument();
  }, SLOW);

  it('says when nothing is listed, without hiding that settlements can still be in Paid', async () => {
    const empty = { data: {
      data: {
        invoices: [], payments: [],
        summary: { totalInvoiced: null, totalPaid: null, totalOutstanding: null, currencies: [], byCurrency: [] },
      },
      meta: { invoiceCount: 0, paymentCount: 0, complete: true },
    } };
    serve(['BP-STATEMENT-VIEW-001'], { [STATEMENT]: () => Promise.resolve(empty) });
    open(`/finance/records/${ID.first}`);

    expect(await screen.findByText('No invoices for this learner.', {}, WAIT)).toBeInTheDocument();
    expect(screen.getByText(/no payments are listed for this learner/i))
      .toHaveTextContent(/paid figure can include ledger settlements/i);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  }, SLOW);

  it('says a missing learner is not found', async () => {
    serve(['BP-STATEMENT-VIEW-001'], { [STATEMENT]: () => failure(404) });
    open(`/finance/records/${ID.first}`);

    expect(await screen.findByRole('alert', {}, WAIT)).toHaveTextContent(/learner not found/i);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  }, SLOW);
});
