/**
 * Feature 19 PAYER-TEXT-7: a grant-only finance preparer reaches the record
 * screen and records a payment without typing a record identifier. The optional
 * invoice proposal field is left empty.
 *
 * The real finance route table with its layout, sidebar, route guards, pages,
 * API clients and projection store. The person has no role label and no school
 * on the profile and holds exactly what a non-restricted stack publishes to the
 * role. Only the signed-in session, unrelated header widgets and the transport
 * are stand-ins; the transport answers only what that person's grants pass.
 */
import type { ReactNode } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const SCHOOL = '99999999-9999-4999-8999-999999999999';
const LEARNER = '11111111-1111-4111-8111-111111111111';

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
    profile: { id: 'person-1', tenant_id: '88888888-8888-4888-8888-888888888888', school_id: null },
    roles: [],
    grantSchools: ['99999999-9999-4999-8999-999999999999'],
    getCurrentOrganizationId: () => '99999999-9999-4999-8999-999999999999',
    isLoading: false,
    hasRole: () => false,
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
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => true }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn(async () => undefined) }));
vi.mock('@/components/layout/AppHeader', () => ({ AppHeader: () => null }));
vi.mock('@/components/mobile/BottomNav', () => ({ BottomNav: () => null }));
vi.mock('@/components/common/HelpReportFAB', () => ({ HelpReportFAB: () => null }));
vi.mock('@/components/pwa/PWAInstallPrompt', () => ({ PWAInstallPrompt: () => null }));
vi.mock('@/components/tenancy-lifecycle/TenantRestrictedBanner', () => ({ TenantRestrictedBanner: () => null }));
vi.mock('@/components/shared/ErrorBoundary', () => ({ ErrorBoundary: ({ children }: { children: ReactNode }) => children }));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { financeRoutes } from '@/routes/finance.routes';
import { emittable, stagingFor } from '@/tests/support/capability-stand-in';

const RECORD = '/finance/adjustments/settlements/new';
const REPORTS = '/finance/reports';
const SETTLE = 'BP-FIN-MANUAL-SETTLEMENT-001';
const VIEW_STATEMENT = 'BP-STATEMENT-VIEW-001';
const money = { amount: '80.00', amount_minor: '8000', currency: 'KES', exponent: 2 };

function signIn(role: 'finance_preparer' | 'finance_approver' | 'teacher') {
  const held = emittable(stagingFor(role));
  const refused = (url: string) => Object.assign(new Error(`403 ${url}`), { response: { status: 403, data: {}, headers: {} } });
  http.get.mockImplementation(async (url: string) => {
    if (url === '/me/capabilities') {
      return {
        data: {
          release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
          items: [...held].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      };
    }
    if (url === '/finance/students/list-for-statements' && held.has(VIEW_STATEMENT)) {
      return { data: { data: [{ id: LEARNER, admission_number: 'ADM-001', profiles: { full_name: 'Ada Learner', email: '', school_id: SCHOOL } }], meta: { hasMore: false, nextCursor: null } } };
    }
    if (url === `/finance/students/${LEARNER}/statement` && held.has(VIEW_STATEMENT)) {
      return { data: { data: { invoices: [], payments: [], summary: { totalInvoiced: null, totalPaid: null, totalOutstanding: null, currencies: [], byCurrency: [] } }, meta: { invoiceCount: 0, paymentCount: 0, complete: true } } };
    }
    throw refused(url);
  });
  http.post.mockImplementation(async (url: string) => {
    if (url === '/finance/settlements/manual' && held.has(SETTLE)) {
      return {
        data: {
          id: '44444444-4444-4444-8444-444444444444', kind: 'cash', reference_namespace: 'cash_receipt',
          reference: 'RCPT-7', student_id: LEARNER, payer_ref: null, payer_text: 'Amina Otieno',
          captured_on: '2026-03-03', money, proposed_obligation_id: null, unallocated: money,
          intent_id: '77777777-7777-4777-8777-777777777777', replayed: false,
          created_at: '2026-03-03T08:30:00.000Z',
        },
      };
    }
    throw refused(url);
  });
}

function app(start = '/start') {
  const router = createMemoryRouter(
    [
      { path: '/start', element: <AppSidebar /> },
      { element: <ProtectedRoute />, children: financeRoutes },
      { path: '*', element: <p>elsewhere</p> },
    ],
    { initialEntries: [start] },
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const linked = () => screen.queryAllByRole('link').map((anchor) => anchor.getAttribute('href'));
async function follow(href: string) {
  await waitFor(() => expect(linked()).toContain(href), { timeout: 15_000 });
  await userEvent.click(screen.getAllByRole('link').find((a) => a.getAttribute('href') === href) as HTMLElement);
}
const heading = () => screen.findByRole('heading', { name: 'Record a cash or bank settlement' }, { timeout: 15_000 });
/** No identifier is required: the one typed-id field left is optional and empty. */
const noRequiredIdentifierField = () => {
  expect(screen.queryByLabelText(/Payer ID|Learner ID|Custody holder ID/)).toBeNull();
  const proposal = screen.getByLabelText(/^Invoice to propose for allocation \(optional\)/);
  expect(proposal).not.toBeRequired();
  expect(proposal).toHaveValue('');
};

/** Fill everything but the learner, then check and record. */
async function recordRest() {
  await userEvent.selectOptions(screen.getByLabelText(/^Method/), 'cash');
  await userEvent.type(screen.getByLabelText(/^Cash receipt number/), 'RCPT-7');
  await userEvent.type(screen.getByLabelText(/^Date received/), '2026-03-03');
  await userEvent.selectOptions(screen.getByLabelText(/^Currency/), 'KES');
  await userEvent.type(screen.getByLabelText(/^Amount received/), '80');
  await userEvent.type(screen.getByLabelText(/^Payer name/), 'Amina Otieno');
  await userEvent.type(screen.getByLabelText(/^Custody evidence reference/), 'BOOK-1');
  await userEvent.click(screen.getByRole('button', { name: 'Check details' }));
  await userEvent.click(screen.getByRole('button', { name: 'Record settlement' }));
  expect(await screen.findByText('Settlement recorded')).toBeInTheDocument();
  const [url, body] = http.post.mock.calls[0];
  expect(url).toBe('/finance/settlements/manual');
  expect(body).toMatchObject({ payer_text: 'Amina Otieno', student_id: LEARNER });
  for (const typed of ['payer_ref', 'custody_holder_id', 'proposed_obligation_id']) expect(body).not.toHaveProperty(typed);
}

async function openStatement() {
  await follow(REPORTS);
  await userEvent.click(await screen.findByRole('button', { name: /Generate Statements/ }, { timeout: 15_000 }));
  await userEvent.click(within(await screen.findByRole('dialog')).getByRole('combobox', { name: /Select Student/ }));
  await userEvent.click(await screen.findByRole('option', { name: /Ada Learner/ }));
  expect(await screen.findByText('Account Summary')).toBeInTheDocument();
}

beforeEach(() => {
  __resetProjectionStoreForTests();
  http.get.mockReset();
  http.post.mockReset();
});

describe('PAYER-TEXT-7 BP-FIN-MANUAL-SETTLEMENT-001 the way in to recording a payment', () => {
  it('BP-FIN-MANUAL-SETTLEMENT-001 row PAYER-TEXT-7: from the menu to a recorded payment', async () => {
    signIn('finance_preparer');
    app();
    await follow(RECORD);
    await heading();
    noRequiredIdentifierField();
    await screen.findByRole('option', { name: 'Ada Learner (ADM-001)' });
    await userEvent.selectOptions(screen.getByLabelText(/^Learner/), LEARNER);
    await recordRest();
  }, 60_000);

  it("BP-FIN-MANUAL-SETTLEMENT-001 row PAYER-TEXT-7: from a learner's statement, with that learner already chosen", async () => {
    signIn('finance_preparer');
    app();
    await openStatement();
    await userEvent.click(screen.getByRole('link', { name: 'Record a payment' }));
    await heading();
    noRequiredIdentifierField();
    await screen.findByRole('option', { name: 'Ada Learner (ADM-001)' });
    expect(screen.getByLabelText(/^Learner/)).toHaveValue(LEARNER);
    await recordRest();
  }, 60_000);

  it('BP-FIN-MANUAL-SETTLEMENT-001 row PAYER-TEXT-7: a statement viewer who cannot record gets no link', async () => {
    signIn('finance_approver');
    app();
    await openStatement();
    expect(screen.queryByRole('link', { name: 'Record a payment' })).toBeNull();
    expect(linked()).not.toContain(RECORD);
  }, 60_000);

  it('BP-FIN-MANUAL-SETTLEMENT-001 row PAYER-TEXT-7: a teacher gets no entry and is refused at the address', async () => {
    signIn('teacher');
    app(RECORD);
    expect(await screen.findByText('elsewhere')).toBeInTheDocument();
    expect(http.post).not.toHaveBeenCalled();
  }, 60_000);
});
