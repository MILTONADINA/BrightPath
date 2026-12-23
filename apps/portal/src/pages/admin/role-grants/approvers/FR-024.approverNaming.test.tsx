/**
 * Feature 60 FR-024: the school administrator reaches the naming of conduct
 * approvers from School access, gated on BP-GRANT-ISSUE-001, and names and
 * withdraws through the published approver routes (feature 30 FR-030).
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RoleGrantsPage from '@/pages/admin/role-grants/RoleGrantsPage';
import ApproversPage from './ApproversPage';

const SCHOOL = '11111111-1111-4111-8111-111111111111';
const PERSON = '22222222-2222-4222-8222-222222222222';
const BASE = `/access/schools/${SCHOOL}/approvers`;
const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  purposes: [] as string[],
  admitted: [] as string[],
}));
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: mocks.get, post: mocks.post },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    roles: [],
    profile: { id: 'actor', tenant_id: 'tenant' },
    getCurrentOrganizationId: () => SCHOOL,
  }),
}));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({
    runWithStepUp: (purpose: string, run: () => Promise<unknown>) => {
      mocks.purposes.push(purpose);
      return run();
    },
  }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({
    status: 'ready',
    fetchedAtMs: Date.now(),
    admitted: new Set(mocks.admitted),
  }),
}));

const nomination = {
  id: '55555555-5555-4555-8555-555555555555',
  family: 'conduct.purpose_grants',
  person_id: PERSON,
  named_by: 'actor',
  effective_from: '2026-12-23T08:00:00.000Z',
  effective_to: '2027-12-01T08:00:00.000Z',
  state: 'ACTIVE',
  withdrawn_at: null,
  withdrawal_reason: null,
  supersedes_id: null,
};
let nominations: unknown[];
let listFailure: unknown;

function mount(path = '/admin/role-grants') {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/admin/role-grants" element={<RoleGrantsPage />} />
          <Route path="/admin/role-grants/approvers" element={<ApproversPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.purposes = [];
  mocks.admitted = ['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001'];
  nominations = [];
  listFailure = null;
  mocks.get.mockImplementation(async (url: string) => {
    if (url === BASE) {
      if (listFailure) throw listFailure;
      return { data: { pagination: 'LIVE_KEYSET', items: nominations, next_cursor: null } };
    }
    if (url === '/access/role-grants/candidates')
      return {
        data: {
          data: [{ id: PERSON, display_name: 'Peter Approver' }],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
        },
      };
    return { data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } } };
  });
  mocks.post.mockImplementation(async (url: string) => {
    nominations = url === BASE ? [nomination] : [{ ...nomination, state: 'WITHDRAWN' }];
    return { data: nominations[0] };
  });
});
afterEach(cleanup);

it('is reached from School access and names a conduct approver with a step-up', async () => {
  mount();
  fireEvent.click(await screen.findByRole('link', { name: 'School approvers' }));
  expect(await screen.findByRole('heading', { name: 'School approvers' })).toBeInTheDocument();
  expect(await screen.findByText('No approver has been named at this school.')).toBeInTheDocument();
  await screen.findByRole('option', { name: 'Peter Approver' });
  fireEvent.change(screen.getByLabelText(/^What they approve/), {
    target: { value: 'conduct.purpose_grants' },
  });
  fireEvent.change(screen.getByLabelText(/^Person/), { target: { value: PERSON } });
  fireEvent.change(screen.getByLabelText(/^Named until/), {
    target: { value: '2027-12-01T08:00' },
  });
  fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Board appointment' } });
  fireEvent.click(screen.getByRole('button', { name: 'Name approver' }));
  expect(await screen.findByText('Approver named.')).toBeInTheDocument();
  const [url, body, config] = mocks.post.mock.calls[0];
  expect(url).toBe(BASE);
  expect(body).toMatchObject({
    family: 'conduct.purpose_grants',
    person_id: PERSON,
    reason: 'Board appointment',
    effective_to: new Date('2027-12-01T08:00').toISOString(),
  });
  expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  expect(mocks.purposes).toEqual(['ROLE_GRANT']);
  const row = await screen.findByRole('row', { name: /Peter Approver/ });
  expect(within(row).getByText('Active')).toBeInTheDocument();
});

it('withdraws a nomination with a reason', async () => {
  nominations = [nomination];
  mount('/admin/role-grants/approvers');
  const row = await screen.findByRole('row', { name: /Peter Approver/ });
  fireEvent.click(within(row).getByRole('button', { name: 'Withdraw' }));
  fireEvent.change(screen.getByLabelText(/^Why it ends/), { target: { value: 'Term ended' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }));
  await screen.findByText('Nomination withdrawn.');
  expect(mocks.post.mock.calls[0][0]).toBe(`${BASE}/${nomination.id}/withdrawals`);
  expect(mocks.post.mock.calls[0][1]).toMatchObject({
    family: 'conduct.purpose_grants',
    reason: 'Term ended',
  });
});

it('offers no entry and names nobody without BP-GRANT-ISSUE-001', async () => {
  mocks.admitted = ['BP-GRANT-REVOKE-001'];
  mount();
  await screen.findByRole('heading', { name: 'People · School access' });
  expect(screen.queryByRole('link', { name: 'School approvers' })).not.toBeInTheDocument();
  cleanup();
  mount('/admin/role-grants/approvers');
  expect(
    await screen.findByText('Naming approvers is not available for this account or school.')
  ).toBeInTheDocument();
  expect(mocks.get).not.toHaveBeenCalledWith(BASE, expect.anything());
});

it('never shows a failed list as empty', async () => {
  listFailure = { response: { status: 500, data: {} } };
  mount('/admin/role-grants/approvers');
  expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
  expect(screen.queryByText('No approver has been named at this school.')).not.toBeInTheDocument();
  listFailure = null;
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() =>
    expect(screen.getByText('No approver has been named at this school.')).toBeInTheDocument()
  );
});

it('says when the release does not offer naming', async () => {
  listFailure = { response: { status: 404, data: { code: 'RELEASE.OPERATION.DISABLED' } } };
  mount('/admin/role-grants/approvers');
  expect(
    await screen.findByText("This is not available in your school's release.")
  ).toBeInTheDocument();
});
