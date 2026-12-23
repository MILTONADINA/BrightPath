/**
 * Feature 30 FR-040: the school administrator names and withdraws approvers
 * from School access, through the published naming operations only.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StepUpProvider } from '@/components/web-session/useStepUp';
import { setCsrfProof } from '@/lib/web-session/csrf-proof';
import { isStatusUrl, statusBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { toHaveNoViolations } from 'jest-axe';
import { axe } from '@/tests/a11y/axe-helper';
import RoleGrantsPage from '@/pages/admin/role-grants/RoleGrantsPage';
import NamedApproversPage from '@/pages/admin/role-grants/approvers/NamedApproversPage';

expect.extend(toHaveNoViolations);

const SCHOOL = '11111111-1111-4111-8111-111111111111';
const COLLEAGUE = '22222222-2222-4222-8222-222222222222';
const SELF = '44444444-4444-4444-8444-444444444444';
const NOMINATION = '33333333-3333-4333-8333-333333333333';
const APPROVERS = `/access/schools/${SCHOOL}/approvers`;

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  fetch: vi.fn(),
  admitted: [] as string[],
  roles: [] as { role: string }[],
}));
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: mocks.get, post: mocks.post },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    roles: mocks.roles,
    profile: { id: '44444444-4444-4444-8444-444444444444', tenant_id: 'tenant' },
    getCurrentOrganizationId: () => '11111111-1111-4111-8111-111111111111',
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
  id: NOMINATION,
  family: 'admissions.expiry',
  person_id: COLLEAGUE,
  named_by: SELF,
  effective_from: '2026-12-01T08:00:00.000Z',
  effective_to: '2027-12-01T08:00:00.000Z',
  state: 'ACTIVE',
  withdrawn_at: null,
  withdrawal_reason: null,
  supersedes_id: null,
};
let listed: unknown[] = [];
let failList = false;

function mount(at = '/admin/role-grants/approvers') {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <StepUpProvider>
        <MemoryRouter initialEntries={[at]}>
          <Routes>
            <Route path="/admin/role-grants" element={<RoleGrantsPage />} />
            <Route path="/admin/role-grants/approvers" element={<NamedApproversPage />} />
          </Routes>
        </MemoryRouter>
      </StepUpProvider>
    </QueryClientProvider>
  );
}

async function fillAndConfirm() {
  await screen.findByRole('option', { name: 'Maria Teacher' });
  fireEvent.change(screen.getByLabelText(/^Person/), { target: { value: COLLEAGUE } });
  fireEvent.change(screen.getByLabelText(/^Approves/), {
    target: { value: 'admissions.capacity' },
  });
  fireEvent.change(screen.getByLabelText(/^Ends/), { target: { value: '2099-01-31T17:00' } });
  fireEvent.change(screen.getByLabelText(/^Reason/), {
    target: { value: 'Appointed by the board' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Name approver' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.admitted = ['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001'];
  mocks.roles = [];
  listed = [];
  failList = false;
  vi.stubEnv('VITE_PORTAL_SESSION_MODE', 'bff');
  vi.stubGlobal('fetch', mocks.fetch);
  setCsrfProof('a'.repeat(43));
  mocks.fetch.mockImplementation(
    async (url: string) =>
      new Response(
        JSON.stringify(
          url.endsWith('/mfa/factors')
            ? [{ factor_ref: '1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d' }]
            : isStatusUrl(url)
              ? statusBodyOf(
                  { userId: SELF, tenantId: null, role: 'school_admin', mustChangePassword: false },
                  'b'.repeat(43)
                )
              : { purpose: 'ROLE_GRANT', expires_at: '2026-11-19T12:15:00Z' }
        ),
        { status: 200 }
      )
  );
  mocks.get.mockImplementation(async (url: string) => {
    if (url === APPROVERS) {
      if (failList) throw new Error('boom');
      return { data: { pagination: 'LIVE_KEYSET', items: listed, next_cursor: null } };
    }
    if (url === '/access/role-grants/candidates') {
      return {
        data: {
          data: [
            { id: COLLEAGUE, display_name: 'Maria Teacher' },
            { id: SELF, display_name: 'The Administrator' },
          ],
          meta: { total: 2, page: 1, limit: 25, hasMore: false },
        },
      };
    }
    return { data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } } };
  });
  mocks.post.mockImplementation(async () => {
    listed = [{ ...nomination, family: 'admissions.capacity' }];
    return { data: listed[0] };
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  setCsrfProof(null);
});

describe('Named approvers (FR-040)', () => {
  it('names a picked colleague from School access after step-up and reads the list again', async () => {
    mocks.post.mockRejectedValueOnce({
      response: { data: { error: { code: 'AUTH.ELEVATION.REQUIRED' } } },
    });
    mount('/admin/role-grants');
    fireEvent.click(await screen.findByRole('link', { name: 'Named approvers' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Named approvers' })
    ).toBeInTheDocument();
    await fillAndConfirm();
    fireEvent.change(await screen.findByLabelText(/Current password/), {
      target: { value: 'ceremony-only' },
    });
    fireEvent.change(document.querySelector('#step-up-code')!, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await screen.findByText('Approver named.');
    expect(mocks.post).toHaveBeenCalledTimes(2);
    const [path, body, config] = mocks.post.mock.calls[1];
    expect(path).toBe(APPROVERS);
    expect(body).toEqual({
      intent_id: expect.any(String),
      family: 'admissions.capacity',
      person_id: COLLEAGUE,
      effective_to: '2099-01-31T17:00:00.000Z',
      reason: 'Appointed by the board',
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(mocks.post.mock.calls[0]).toEqual(mocks.post.mock.calls[1]);
    const rows = await screen.findByRole('list', { name: 'Nominations' });
    expect(within(rows).getByText(/Programme and period capacity/)).toBeInTheDocument();
    expect(within(rows).getByText(/Maria Teacher/)).toBeInTheDocument();
  });

  it('offers no way to name yourself and only the four admissions families', async () => {
    mount();
    await screen.findByRole('option', { name: 'Maria Teacher' });
    expect(screen.queryByRole('option', { name: 'The Administrator' })).not.toBeInTheDocument();
    const families = within(screen.getByLabelText(/^Approves/)).getAllByRole('option');
    expect(families.map((option) => option.getAttribute('value'))).toEqual([
      '',
      'admissions.evidence_criteria',
      'admissions.offer_terms',
      'admissions.expiry',
      'admissions.capacity',
    ]);
  });

  it.each([
    ['APPROVER_PERSON_NOT_IN_SCHOOL', /not recorded as a member of this school/i],
    ['APPROVER_SELF_NAMING', /cannot name or withdraw yourself/i],
    ['APPROVER_ALREADY_NAMED', /already named for this purpose/i],
    ['APPROVER_ISSUER_REQUIRED', /only a current school administrator/i],
    ['ACCESS.GRANT.DUTY_CONFLICT', /holds a duty that must stay with someone else/i],
  ])('shows the refusal %s in words and claims no success', async (code, words) => {
    mocks.post.mockRejectedValue({
      response: { data: { error: { code, correlation_id: 'ref-1' } } },
    });
    mount();
    await fillAndConfirm();
    expect(await screen.findByText(words)).toBeInTheDocument();
    expect(screen.queryByText('Approver named.')).not.toBeInTheDocument();
  });

  it.each([
    [503, 'RELEASE_AUTHORITY_UNAVAILABLE'],
    [503, 'RELEASE.AUTHORITY.UNAVAILABLE'],
    [404, 'RELEASE.OPERATION.DISABLED'],
  ])('says a %s %s naming is not in the release', async (status, code) => {
    mocks.post.mockRejectedValue({ response: { status, data: { code } } });
    mount();
    await fillAndConfirm();
    expect(
      await screen.findByText(/This is not available in your school’s release\./)
    ).toBeInTheDocument();
    expect(screen.queryByText(/could not be confirmed/i)).not.toBeInTheDocument();
  });

  it('says a release-refused list is not in the release, never that none is named', async () => {
    mocks.get.mockRejectedValue({
      response: { status: 503, data: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } },
    });
    mocks.admitted = ['BP-GRANT-REVOKE-001'];
    mount();
    expect(
      await screen.findByText(/This is not available in your school’s release\./)
    ).toBeInTheDocument();
    expect(screen.queryByText('No approver is named yet.')).not.toBeInTheDocument();
  });

  it('retries an unconfirmed naming with the same intent', async () => {
    mocks.post.mockRejectedValueOnce({ response: { status: 503, data: {} } });
    mount();
    await fillAndConfirm();
    fireEvent.click(await screen.findByRole('button', { name: 'Retry same request' }));
    await screen.findByText('Approver named.');
    expect(mocks.post.mock.calls[1]).toEqual(mocks.post.mock.calls[0]);
  });

  it('withdraws a live nomination only with a reason', async () => {
    listed = [nomination];
    mocks.post.mockResolvedValue({ data: { ...nomination, state: 'WITHDRAWN' } });
    mount();
    fireEvent.click(await screen.findByRole('button', { name: /^Withdraw/ }));
    const dialog = screen.getByRole('dialog', { name: 'Withdraw this approver?' });
    expect(within(dialog).getByRole('button', { name: 'Confirm withdrawal' })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/^Reason/), {
      target: { value: 'Left the panel' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm withdrawal' }));
    await screen.findByText('Approver withdrawn.');
    expect(mocks.post).toHaveBeenCalledWith(
      `${APPROVERS}/${NOMINATION}/withdrawals`,
      { intent_id: expect.any(String), family: 'admissions.expiry', reason: 'Left the panel' },
      expect.anything()
    );
  });

  it('shows a failed list as a failure with a retry, never as empty', async () => {
    failList = true;
    mount();
    expect(await screen.findByText(/Could not load\. Try again\./)).toBeInTheDocument();
    expect(screen.queryByText('No approver is named yet.')).not.toBeInTheDocument();
    failList = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No approver is named yet.')).toBeInTheDocument();
  });

  it('asks only for the two grant capabilities and reads nothing without them', async () => {
    mocks.admitted = ['BP-REPORT-VIEW-001'];
    mount();
    expect(await screen.findByText(/not available/i)).toBeInTheDocument();
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('gives a revoke-only administrator withdrawal and no naming form', async () => {
    mocks.admitted = ['BP-GRANT-REVOKE-001'];
    listed = [nomination];
    mount();
    expect(await screen.findByRole('button', { name: /^Withdraw/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Name approver' })).not.toBeInTheDocument();
  });

  it('is opened by the live grant alone, and a release build has neither page nor link', async () => {
    const projection = {
      status: 'ready' as const,
      admitted: new Set(mocks.admitted),
      fetchedAtMs: Date.now(),
    };
    expect(routeAdmittedByGrant('/admin/role-grants/approvers', projection)).toBe(true);
    vi.stubEnv('MODE', 'production');
    expect(routeAdmittedByGrant('/admin/role-grants/approvers', projection)).toBe(false);
    mount('/admin/role-grants');
    await screen.findByRole('heading', { name: 'People · School access' });
    expect(screen.queryByRole('link', { name: 'Named approvers' })).not.toBeInTheDocument();
  });

  it('has no detectable accessibility violation', async () => {
    listed = [nomination];
    mount();
    await screen.findByRole('list', { name: 'Nominations' });
    await waitFor(() =>
      expect(screen.getByRole('option', { name: 'Maria Teacher' })).toBeInTheDocument()
    );
    expect(await axe(document.body)).toHaveNoViolations();
  });
});
