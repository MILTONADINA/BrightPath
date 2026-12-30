/**
 * Feature 19 FR-016.a / FR-028.a, feature 18 FR-019.a and feature 31 FR-033.a:
 * approvers and statement viewers reach their screens and act by grant alone.
 *
 * The real route guards, sidebar, pages, API clients and projection store. The
 * signed-in person has no role label and no school on the profile, and holds
 * exactly what a non-restricted stack publishes to their role. The transport
 * answers only the routes that person's grants pass and refuses the rest, so
 * "cannot" is the server's refusal shown on the screen.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  // The route guard installs its password-change response handler on the client.
  interceptors: { response: { use: () => 0 } },
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));
vi.mock('@/lib/backend-api', () => ({ backendApi: http }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: '00000000-0000-4000-8000-000000000001', school_id: null },
    roles: [],
    grantSchools: ['00000000-0000-4000-8000-000000000002'],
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

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import FinanceReports from '@/pages/finance/FinanceReports';
import CorrectionApprovalsPage from '@/pages/finance/adjustments/CorrectionApprovalsPage';
import FeeDraftsPage from '@/pages/finance/collection/FeeDraftsPage';
import ReversalsPage from '@/pages/finance/collection/ReversalsPage';
import { IDS, correction, money } from '@/tests/features/feature-18/fr-007-fixtures';
import { emittable, stagingFor } from '@/tests/support/capability-stand-in';

/** What the staging projection answers each role (never two duties in one person). */
const APPROVER = [...stagingFor('finance_approver')];
const PREPARER = [...stagingFor('finance_preparer')];
const TEACHER = [...stagingFor('teacher')];

const REVERSAL = '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const STUDENT = IDS.student;
const reversal = (status: string) => ({
  id: REVERSAL, kind: 'reversal', origin: 'manual', obligation_id: null, settlement_id: IDS.settlement,
  amount: '500.00', currency: 'KES', status, correction_of: null, version: 1, is_payment: false,
});
const draft = {
  id: 'd1', tenant_id: 't1', policy_id: 'd1', status: 'draft', revision: 3, version_no: null,
  organization_id: 'Leaf School', academic_year_id: 'ay-2026', name: 'Tuition', cohort_grade_level_id: null,
  cohort_all_grades: true, currency: 'KES', due_rule: 'day_of_month', due_offset: 10,
  discount_precedence: ['sibling'], fee_structure_ids: ['fs-1'], lines: [], created_by: 'u1', updated_by: 'u1',
  published_by: null, published_at: null, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z',
};
const feePage = (rows: unknown[]) => ({
  data: rows, meta: { total: rows.length, limit: 25, hasMore: false, nextCursor: null },
});
const correctionList = {
  items: [{
    id: IDS.correction, source_id: IDS.settlement, kind: 'refund', money: money('KES', '20000', 2),
    state: 'pending_approval', prepared_by: '88888888-8888-4888-8888-888888888888', caller_is_preparer: false,
    created_at: '2026-11-11T08:00:00.000Z',
  }],
  next_cursor: null,
  completeness: 'COMPLETE',
};
const correctionDetail = {
  ...correction('pending_approval'), reason: 'Paid twice at the desk', evidence_ref: 'CASHBOOK-12',
  destination_ref: 'BANK-REF-9', created_at: '2026-11-11T08:00:00.000Z', decided_at: null, decision_note: null,
  source_remaining: money('KES', '150000', 2), source_version: 0, caller_is_preparer: false,
};

interface Route_ { url: RegExp; any: string[]; body: (params?: Record<string, unknown>) => unknown }
const REVERSAL_DECIDE = 'BP-PAYMENT-REVERSAL-001:APPROVE';
const CORRECTION_DECIDE = 'BP-FIN-CORRECTION-001:APPROVE';
const READS: Route_[] = [
  { url: /^\/finance\/ledger-reports\/settlements$/, any: ['BP-FIN-VIEW-001'], body: () => ({ as_of: '2026-12-29T00:00:00.000Z', source_version: '1', cohort_digest: 'd', settlement_count: 0, currency_groups: [], untracked_states: [], rows: [], next_cursor: null, completeness: 'COMPLETE' }) },
  { url: /^\/finance\/reversals$/, any: ['BP-FIN-VIEW-001'], body: () => ({ data: [reversal('requested')], next_cursor: null, complete: true }) },
  { url: /^\/finance\/fee-policy-drafts$/, any: ['BP-FEE-POLICY-DRAFT-001', 'BP-FEE-POLICY-PUBLISH-001'], body: (params) => feePage(params?.status === 'published' ? [] : [draft]) },
  { url: /^\/finance\/corrections$/, any: ['BP-FIN-CORRECTION-001', CORRECTION_DECIDE], body: () => correctionList },
  { url: /^\/finance\/corrections\/[0-9a-f-]+$/, any: ['BP-FIN-CORRECTION-001', CORRECTION_DECIDE], body: () => correctionDetail },
  { url: /^\/finance\/students\/list-for-statements$/, any: ['BP-STATEMENT-VIEW-001'], body: () => ({ data: [{ id: STUDENT, admission_number: 'ADM-1', profiles: { full_name: 'Amani Otieno', email: 'synthetic@example.org', school_id: 's1' } }], meta: { hasMore: false } }) },
  { url: /^\/finance\/students\/[0-9a-f-]+\/statement$/, any: ['BP-STATEMENT-VIEW-001'], body: () => ({ data: { invoices: [], payments: [], summary: { totalInvoiced: null, totalPaid: null, totalOutstanding: null, currencies: [], byCurrency: [] } }, meta: { invoiceCount: 0, paymentCount: 0, complete: true } }) },
];
const WRITES: Route_[] = [
  { url: /^\/finance\/reversals\/[0-9a-f-]+\/decision$/, any: [REVERSAL_DECIDE], body: () => reversal('applied') },
  { url: /^\/finance\/fee-policy-drafts\/d1\/publish$/, any: ['BP-FEE-POLICY-PUBLISH-001'], body: () => ({ ...draft, status: 'published', version_no: 1 }) },
  { url: /^\/finance\/corrections\/[0-9a-f-]+\/approve$/, any: [CORRECTION_DECIDE], body: () => correction('approved') },
];

function answer(table: Route_[], held: ReadonlySet<string>, url: string, params?: Record<string, unknown>) {
  const route = table.find((candidate) => candidate.url.test(url));
  if (!route) throw new Error(`unexpected ${url}`);
  if (!route.any.some((id) => held.has(id))) {
    throw Object.assign(new Error(`403 ${url}`), { response: { status: 403, data: {}, headers: {} } });
  }
  return { data: route.body(params) };
}

function signIn(grants: string[]) {
  const held = emittable(grants);
  expect([...held].sort()).toEqual([...grants].sort());
  http.get.mockImplementation(async (url: string, config?: { params?: Record<string, unknown> }) => {
    if (url === '/me/capabilities') {
      return {
        data: {
          release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
          items: [...held].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      };
    }
    return answer(READS, held, url, config?.params);
  });
  http.post.mockImplementation(async (url: string) => answer(WRITES, held, url));
}

const REVERSALS = '/finance/collection/reversals';
const FEE_DRAFTS = '/finance/collection/fee-drafts';
const APPROVALS = '/finance/adjustments/corrections/approvals';
const REPORTS = '/finance/reports';
const PAGES: [string, () => JSX.Element][] = [
  [REVERSALS, () => <ReversalsPage />],
  [FEE_DRAFTS, () => <FeeDraftsPage />],
  [APPROVALS, () => <CorrectionApprovalsPage />],
  [REPORTS, () => <FinanceReports />],
];

function Shell() {
  return (<><AppSidebar /><Outlet /></>);
}

function app(start = '/start') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[start]}>
        <Routes>
          <Route path="/start" element={<AppSidebar />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Shell />}>
              {PAGES.map(([path, page]) => (
                <Route key={path} path={path} element={<RBACRoute path={path}>{page()}</RBACRoute>} />
              ))}
            </Route>
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const linked = () => screen.queryAllByRole('link').map((anchor) => anchor.getAttribute('href'));
async function follow(href: string) {
  await waitFor(() => expect(linked()).toContain(href));
  fireEvent.click(screen.getAllByRole('link').find((a) => a.getAttribute('href') === href) as HTMLElement);
}
const posted = () => http.post.mock.calls.map(([url]) => url as string);

beforeEach(() => {
  __resetProjectionStoreForTests();
  http.get.mockReset();
  http.post.mockReset();
});

/** Every finance read the screens made, by address. */
const financeReads = () => http.get.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith('/finance/'));

async function openDraft() {
  await follow(FEE_DRAFTS);
  await userEvent.click(await screen.findByRole('button', { name: /Tuition/ }));
}

async function publish() {
  await userEvent.click(screen.getByRole('button', { name: 'Publish version' }));
  const dialog = await screen.findByRole('dialog', { name: 'Publish this fee version?' });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Publish and freeze' }));
}

async function approve() {
  await userEvent.click(await screen.findByRole('button', { name: 'Open refund correction of KES 200.00' }));
  await userEvent.click(await screen.findByRole('radio', { name: 'Approve' }));
  await userEvent.click(screen.getByRole('button', { name: 'Submit decision' }));
}

describe('an approver with grants and no role label', () => {
  it('BP-PAYMENT-REVERSAL-001 row FR-028: reaches the reversal queue and applies', async () => {
    signIn(APPROVER);
    app();
    await follow(REVERSALS);
    await userEvent.click(await screen.findByRole('button', { name: `Apply reversal ${REVERSAL}` }));
    await waitFor(() => expect(posted()).toEqual([`/finance/reversals/${REVERSAL}/decision`]));
    expect(http.post.mock.calls[0][1]).toMatchObject({ decision: 'apply' });
    expect(await screen.findByText('Recorded: applied')).toBeInTheDocument();
  });

  it('BP-FIN-CORRECTION-001 row FR-019: reaches the corrections waiting and approves one', async () => {
    signIn(APPROVER);
    app();
    await follow(APPROVALS);
    await approve();
    await waitFor(() => expect(posted()).toEqual([`/finance/corrections/${IDS.correction}/approve`]));
  });

  it('BP-FEE-POLICY-PUBLISH-001 row FR-016: reaches the fee drafts and publishes the listed revision', async () => {
    signIn(APPROVER);
    app();
    await openDraft();
    await publish();
    await waitFor(() => expect(posted()).toEqual(['/finance/fee-policy-drafts/d1/publish']));
    expect(http.post.mock.calls[0][1]).toEqual({ expected_revision: 3 });
    expect(await screen.findByText('Version 1 published and frozen.')).toBeInTheDocument();
  });
});

describe('a preparer with grants and no role label cannot approve: the server refuses and the screen says so', () => {
  it('BP-PAYMENT-REVERSAL-001 row FR-028: applying a reversal is refused', async () => {
    signIn(PREPARER);
    app();
    await follow(REVERSALS);
    await userEvent.click(await screen.findByRole('button', { name: `Apply reversal ${REVERSAL}` }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('Recorded: applied')).not.toBeInTheDocument();
  });

  it('BP-FIN-CORRECTION-001 row FR-019: has no menu entry for the approvals, and a decision is refused', async () => {
    signIn(PREPARER);
    app(APPROVALS);
    await approve();
    await waitFor(() => expect(posted()).toEqual([`/finance/corrections/${IDS.correction}/approve`]));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(linked()).not.toContain(APPROVALS);
  });

  it('BP-FEE-POLICY-PUBLISH-001 row FR-016: publishing a draft is refused', async () => {
    signIn(PREPARER);
    app();
    await openDraft();
    await publish();
    await waitFor(() => expect(posted()).toEqual(['/finance/fee-policy-drafts/d1/publish']));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText(/^Version \d+ published and frozen\.$/)).not.toBeInTheDocument();
  });
});

describe('a statement viewer with that grant alone', () => {
  it('BP-STATEMENT-VIEW-001 row FR-033: reaches the statements screen, reads the learner list and nothing else until one is chosen, then opens a statement', async () => {
    signIn(['BP-STATEMENT-VIEW-001']);
    app();
    await follow(REPORTS);
    await userEvent.click(await screen.findByRole('button', { name: /Generate Statements/ }));
    await waitFor(() => expect(financeReads()).toEqual(['/finance/students/list-for-statements']));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('combobox', { name: /Select Student/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Amani Otieno/ }));
    expect(await screen.findByText('Account Summary')).toBeInTheDocument();
    expect(financeReads()).toEqual(['/finance/students/list-for-statements', `/finance/students/${STUDENT}/statement`]);
    const list = http.get.mock.calls.find(([url]) => url === '/finance/students/list-for-statements');
    expect(list?.[1]?.params).not.toHaveProperty('school_id');
  });
});

describe('a person with neither sees none of them', () => {
  it('feature 41 FR-010.a: a teacher gets no finance entry', async () => {
    signIn(TEACHER);
    app();
    await waitFor(() => expect(linked().length).toBeGreaterThan(0));
    for (const href of [REVERSALS, FEE_DRAFTS, APPROVALS, REPORTS]) expect(linked()).not.toContain(href);
  });

  it.each([REVERSALS, FEE_DRAFTS, APPROVALS, REPORTS])('feature 41 FR-010.a: %s typed directly is refused', async (path) => {
    signIn(TEACHER);
    app(path);
    expect(await screen.findByText('elsewhere')).toBeInTheDocument();
    expect(financeReads()).toEqual([]);
  });

  it('BP-STATEMENT-VIEW-001 row FR-033: finance viewing without the statement duty does not open the statements', async () => {
    signIn(['BP-FIN-VIEW-001']);
    app(REPORTS);
    expect(await screen.findByText('elsewhere')).toBeInTheDocument();
    expect(financeReads()).toEqual([]);
  });
});
