import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StepUpProvider } from '@/components/web-session/useStepUp';
import { getCsrfProof, setCsrfProof } from '@/lib/web-session/csrf-proof';
import { isStatusUrl, statusBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import { axe } from '@/tests/a11y/axe-helper';
import RoleGrantsPage from '@/pages/admin/role-grants/RoleGrantsPage';
import { emittable } from '@/tests/support/capability-stand-in';

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), fetch: vi.fn(), role: 'school_admin',
  admitted: ['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001'], school: '11111111-1111-4111-8111-111111111111' as string | null }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: mocks.get, post: mocks.post } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({
  roles: [{ role: mocks.role }], profile: { id: 'actor', tenant_id: 'tenant' },
  getCurrentOrganizationId: () => mocks.school,
}) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', fetchedAtMs: Date.now(),
    admitted: emittable(mocks.admitted) }),
}));
const grant = { id: '33333333-3333-4333-8333-333333333333', principal_id: '22222222-2222-4222-8222-222222222222',
  principal_display_name: 'Maria Teacher', school_id: '11111111-1111-4111-8111-111111111111',
  role: 'teacher', operations: [], granted_by: { id: 'actor', display_name: 'School Administrator' },
  granted_at: '2026-11-19T08:00:00.000Z', effective_from: '2026-12-01T08:00:00.000Z',
  effective_to: null, state: 'ACTIVE', revoked_at: null, revocation_reason: null };
const factor = '1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d';
const secret = 'ceremony-only-password';
const rotatedCsrf = 'b'.repeat(43);
function mount() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <StepUpProvider><RoleGrantsPage /></StepUpProvider>
  </QueryClientProvider>);
}
async function issue() {
  await waitFor(() => expect(screen.getByRole('button', { name: 'Grant access' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
  fireEvent.change(screen.getByLabelText(/^Staff member/), { target: { value: grant.principal_id } });
  fireEvent.change(screen.getByLabelText(/^Effective start/), { target: { value: '2026-12-01T08:00' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm grant' }));
}
async function confirm() {
  fireEvent.change(await screen.findByLabelText(/Current password/), { target: { value: secret } });
  fireEvent.change(document.querySelector('#step-up-code')!, { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
}
beforeEach(() => {
  mocks.role = 'school_admin'; mocks.admitted = ['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001'];
  mocks.school = '11111111-1111-4111-8111-111111111111';
  vi.clearAllMocks(); mocks.role = 'school_admin'; vi.stubEnv('VITE_PORTAL_SESSION_MODE', 'bff');
  vi.stubGlobal('fetch', mocks.fetch); setCsrfProof('a'.repeat(43));
  // A step-up rotates the session handle, so the client re-reads the status for the new CSRF proof.
  mocks.fetch.mockImplementation(async (url: string) => new Response(JSON.stringify(
    url.endsWith('/mfa/factors') ? [{ factor_ref: factor }] :
      isStatusUrl(url) ? statusBodyOf({ userId: '44444444-4444-4444-8444-444444444444', tenantId: null,
        role: 'school_admin', mustChangePassword: false }, rotatedCsrf) :
        { purpose: 'ROLE_GRANT', expires_at: '2026-11-19T12:15:00Z' }), { status: 200 }));
  mocks.get.mockImplementation(async (url: string, config?: { params?: { page?: number } }) => ({ data: url === '/access/role-grants/candidates'
    ? { data: [{ id: grant.principal_id, display_name: 'Maria Teacher' }], meta: { total: 1, page: 1, limit: 25, hasMore: false } }
    : { data: [{ ...grant, principal_display_name: config?.params?.page === 2 ? 'Second Person' : 'Maria Teacher' }],
      meta: { total: 26, page: config?.params?.page ?? 1, limit: 25, hasMore: config?.params?.page !== 2 } } }));
  mocks.post.mockResolvedValue({ data: grant });
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); setCsrfProof(null); });
it('renders server rows and paginates the access list', async () => {
  mount(); expect(await screen.findByText('School Administrator')).toBeInTheDocument();
  expect(screen.getByText(grant.granted_at)).toBeInTheDocument();
  expect(screen.getByText('ACTIVE')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Next access page' }));
  expect(await screen.findByText('Second Person')).toBeInTheDocument();
  expect(mocks.get).toHaveBeenCalledWith('/access/role-grants', { params: { page: 2, limit: 25, status: 'active' } });
});
it('sends status and person filters and resets pagination', async () => {
  mount(); await screen.findByText('School Administrator');
  fireEvent.change(screen.getByLabelText('Access status'), { target: { value: 'revoked' } });
  await waitFor(() => expect(mocks.get).toHaveBeenCalledWith('/access/role-grants', { params: { page: 1, limit: 25, status: 'revoked' } }));
  fireEvent.click(await screen.findByRole('button', { name: 'Show only Maria Teacher' }));
  await waitFor(() => expect(mocks.get).toHaveBeenCalledWith('/access/role-grants', { params: {
    page: 1, limit: 25, status: 'revoked', principalId: grant.principal_id } }));
  // B1231: the person is picked from the list; no id is typed or pasted anywhere.
  expect(screen.queryByRole('textbox', { name: /principal id/i })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show everyone' }));
  expect(screen.queryByRole('button', { name: 'Show everyone' })).not.toBeInTheDocument();
});
it('steps up on server refusal, retries the identical intent, and confines the password to the ceremony', async () => {
  mocks.post.mockRejectedValueOnce({ response: { data: { error: { code: 'AUTH.ELEVATION.REQUIRED' } } } });
  mount(); await issue(); await confirm();
  await screen.findByText('Access granted.');
  expect(mocks.post.mock.calls).toHaveLength(2);
  expect(mocks.post.mock.calls[1]).toEqual(mocks.post.mock.calls[0]);
  expect(mocks.post.mock.calls[0][2].headers['Idempotency-Key']).toBe(mocks.post.mock.calls[0][1].intent_id);
  const ceremony = mocks.fetch.mock.calls.find(([url]) => url.endsWith('/elevate'))!;
  expect(ceremony[0]).toBe('/api/v1/auth/web-session/elevate');
  expect(JSON.parse(ceremony[1].body)).toEqual({ purpose: 'ROLE_GRANT', password: secret, factor_ref: factor, code: '123456' });
  expect(mocks.fetch.mock.calls.some(([url]) => url.endsWith('/mfa/factors'))).toBe(true);
  // The retry runs under the proof re-derived after the step-up, never the stale one.
  expect(mocks.fetch.mock.calls.some(([url]) => isStatusUrl(url))).toBe(true);
  expect(getCsrfProof()).toBe(rotatedCsrf);
  for (const call of [...mocks.get.mock.calls, ...mocks.post.mock.calls,
    ...mocks.fetch.mock.calls.filter(([url]) => !url.endsWith('/elevate'))]) {
    expect(JSON.stringify(call)).not.toContain(secret);
  }
});
it('skips the ceremony when the server accepts an existing live elevation and refreshes the list', async () => {
  mount(); await screen.findByText('School Administrator');
  const before = mocks.get.mock.calls.filter(([url]) => url === '/access/role-grants').length;
  await issue(); await screen.findByText('Access granted.');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(mocks.fetch).not.toHaveBeenCalled();
  expect(mocks.post).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(mocks.get.mock.calls.filter(([url]) => url === '/access/role-grants').length).toBeGreaterThan(before));
});
it('revokes a row after in-page confirmation and refreshes server state', async () => {
  mount(); await screen.findByText('School Administrator');
  fireEvent.click(screen.getByRole('button', { name: 'Revoke access' }));
  expect(screen.getByRole('dialog', { name: 'Remove this access?' })).toBeInTheDocument();
  expect(mocks.post).not.toHaveBeenCalled();
  mocks.get.mockResolvedValue({ data: { data: [{ ...grant, state: 'REVOKED' }], meta: { total: 1, page: 1, limit: 25, hasMore: false } } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm revocation' }));
  expect(await screen.findByText('REVOKED')).toBeInTheDocument();
  expect(mocks.post.mock.calls[0][0]).toBe(`/access/role-grants/${grant.id}/revocations`);
});
it('does not retry a grant when the ceremony is cancelled', async () => {
  mocks.post.mockRejectedValue({ response: { data: { code: 'AUTH.ELEVATION.REQUIRED' } } });
  mount(); await issue(); await screen.findByRole('dialog', { name: 'Confirm it is you' });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(mocks.post).toHaveBeenCalledTimes(1);
});

  it.each([
    ['ACCESS.GRANT.SELF_ESCALATION', /cannot grant access to yourself/i],
    ['ACCESS.GRANT.CEILING_EXCEEDED', /exceeds your delegation authority/i],
    ['ACCESS.GRANT.DUPLICATE', /already has this role/i],
    ['ACCESS.GRANT.DUTY_CONFLICT', /preparer and approver must be different people/i],
    ['ACCESS.GRANT.NOT_FOUND', /school or staff member was not found/i],
    ['ACCESS.GRANT.STALE_GRANTOR', /authority has changed/i],
    ['ACCESS.GRANT.VERSION_CONFLICT', /already revoked/i],
    ['ACCESS.GRANT.LAST_ADMINISTRATOR', /keep at least one/i],
    ['IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', /request reference is bound/i],
  ])('renders typed denial %s without claiming success', async (code, message) => {
    mocks.post.mockRejectedValue({ response: { data: { error: { code, correlation_id: 'ref-123' } } } });
    mount(); await issue();
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.getByText(/Reference: ref-123/)).toBeTruthy();
    expect(screen.queryByText('Access granted.')).toBeNull();
  });

  it('allows a corrected new request after a definite typed refusal', async () => {
    mocks.post.mockRejectedValueOnce({ response: { status: 409, data: { error: { code: 'ACCESS.GRANT.DUPLICATE' } } } });
    mount(); await issue();
    fireEvent.click(await screen.findByRole('button', { name: 'Start a corrected request' }));
    await issue(); await screen.findByText('Access granted.');
    expect(mocks.post.mock.calls[1][1].intent_id).not.toBe(mocks.post.mock.calls[0][1].intent_id);
  });

  it('offers only the three delegable roles and binds the school', async () => {
    mount(); await waitFor(() => expect(screen.getByRole('button', { name: 'Grant access' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
    const roles = screen.getByLabelText('Role') as HTMLSelectElement;
    expect(Array.from(roles.options).map((option) => option.value)).toEqual(['teacher', 'finance_preparer', 'finance_approver']);
    expect((screen.getByLabelText('School') as HTMLSelectElement).value).toBe(grant.school_id);
    expect(mocks.get).toHaveBeenCalledWith('/access/role-grants/candidates', { params: {
      schoolId: grant.school_id, q: '', page: 1, limit: 25,
    } });
    expect(mocks.get.mock.calls.every(([url]) => url !== '/staff')).toBe(true);
  });

  it('keeps an ambiguous issue frozen when a later retry is refused before replay', async () => {
    mocks.post.mockRejectedValueOnce(new Error('Lost response')).mockRejectedValueOnce({ response: {
      data: { error: { code: 'VALIDATION.FIELD_INVALID' } }, status: 400,
    } });
    mount(); await issue();
    fireEvent.click(await screen.findByRole('button', { name: 'Retry same request' }));
    await screen.findByText(/Check the effective dates/);
    expect(screen.queryByRole('button', { name: 'Start a corrected request' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Grant access' })).toBeDisabled();
  });

  it('reuses the header, body intent and payload after a lost response', async () => {
    mocks.post.mockRejectedValueOnce(new Error('Lost response'));
    mount(); await issue();
    fireEvent.click(await screen.findByRole('button', { name: 'Retry same request' }));
    await screen.findByText('Access granted.');
    expect(mocks.post).toHaveBeenCalledTimes(2);
    expect(mocks.post.mock.calls[1]).toEqual(mocks.post.mock.calls[0]);
  });

  it('has labelled, keyboard-focusable dialogs without detectable axe violations', async () => {
    mount(); await waitFor(() => expect(screen.getByRole('button', { name: 'Grant access' })).toBeEnabled());
    expect((await axe(document.body)).violations).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
    const dialog = screen.getByRole('dialog', { name: 'Grant school access' });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect((await axe(dialog as HTMLElement)).violations).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it.each(['teacher', 'finance', 'principal', 'platform_admin', 'school_owner', 'school_admin'])('denies direct page access for %s when the projection admits no grant operation (OWNER-GRANT-001)', (role) => {
    mocks.role = role; mocks.admitted = []; mount();
    expect(screen.getByText(/not available for this account/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Grant access' })).toBeNull();
    expect(mocks.get).not.toHaveBeenCalled();
  });
it('cancels row revocation without sending a mutation or opening the ceremony', async () => {
  mount(); await screen.findByText('School Administrator');
  fireEvent.click(screen.getByRole('button', { name: 'Revoke access' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(mocks.post).not.toHaveBeenCalled(); expect(mocks.fetch).not.toHaveBeenCalled();
});
it('does not replay an old request after unmount during step-up', async () => {
  mocks.post.mockRejectedValueOnce({ response: { data: { code: 'AUTH.ELEVATION.REQUIRED' } } });
  mount(); await issue(); await screen.findByLabelText(/Current password/);
  cleanup();
  await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
  expect(mocks.fetch.mock.calls.some(([url]) => url.endsWith('/elevate'))).toBe(false);
});

it('OWNER-GRANT-001: an invited administrator with no profile school acts in the single school of its own active grants', async () => {
  mocks.role = 'none'; mocks.school = null;
  mocks.get.mockImplementation((url: string, config?: { params?: { principalId?: string } }) =>
    Promise.resolve({ data: url === '/access/role-grants' && config?.params?.principalId === 'actor'
      ? { data: [{ ...grant, principal_id: 'actor', role: 'school_administrator' }], meta: { total: 1, page: 1, limit: 100, hasMore: false } }
      : { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } } }));
  mount();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Grant access' })).toBeTruthy());
  expect(mocks.get).toHaveBeenCalledWith('/access/role-grants', { params: { page: 1, limit: 100, principalId: 'actor', status: 'active' } });
});
it('OWNER-GRANT-001: grants in several schools fail closed instead of picking one', async () => {
  mocks.school = null;
  mocks.get.mockResolvedValue({ data: { data: [{ ...grant, principal_id: 'actor' }, { ...grant, id: 'g2', principal_id: 'actor', school_id: '44444444-4444-4444-8444-444444444444' }],
    meta: { total: 2, page: 1, limit: 100, hasMore: false } } });
  mount();
  expect(await screen.findByText(/not available for this account/i)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Grant access' })).toBeNull();
});
