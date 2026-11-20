import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axe } from '@/tests/a11y/axe-helper';
import RoleGrantsPage from './RoleGrantsPage';

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), stepUp: vi.fn(), role: 'school_admin' }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: mocks.get, post: mocks.post } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({
  roles: [{ role: mocks.role }], profile: { id: 'actor', tenant_id: 'tenant' },
  getCurrentOrganizationId: () => '11111111-1111-4111-8111-111111111111',
}) }));
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => ({ requestStepUp: mocks.stepUp }) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', fetchedAtMs: Date.now(),
    admitted: new Set(['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001']) }),
}));
const grant = { id: '33333333-3333-4333-8333-333333333333', principal_id: '22222222-2222-4222-8222-222222222222',
  organization_id: '11111111-1111-4111-8111-111111111111', role: 'teacher', granted_by: 'actor',
  effective_from: '2026-12-01T08:00:00.000Z', effective_to: null, state: 'ACTIVE' };
function mount() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
    <RoleGrantsPage />
  </QueryClientProvider>);
}
async function issue() {
  await waitFor(() => expect(screen.getByRole('button', { name: 'Grant access' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
  fireEvent.change(screen.getByLabelText(/^Staff member/), { target: { value: grant.principal_id } });
  fireEvent.change(screen.getByLabelText(/^Effective start \(UTC\)/), { target: { value: '2026-12-01T08:00' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm grant' }));
}
beforeEach(() => {
  vi.clearAllMocks(); mocks.role = 'school_admin'; mocks.stepUp.mockResolvedValue(true);
  mocks.get.mockResolvedValue({ data: { data: [{ id: 'staff-row', user_id: '44444444-4444-4444-8444-444444444444', profile_id: grant.principal_id,
    organization_id: grant.organization_id, profiles: { full_name: 'Maria Teacher' }, staff_number: 'T1' }],
  meta: { total: 1, page: 1, limit: 25 } } });
  mocks.post.mockResolvedValue({ data: grant });
});
afterEach(cleanup);
describe('school role grants', () => {
  it('issues the selected staff principal and shows the returned grant', async () => {
    mount(); await issue();
    expect(await screen.findByText('Access granted.')).toBeTruthy();
    const [url, body, config] = mocks.post.mock.calls[0];
    expect(url).toBe('/access/role-grants');
    expect(body).toMatchObject({ principal_id: grant.principal_id, role: 'teacher',
      organization_id: grant.organization_id, effective_from: '2026-12-01T08:00:00.000Z' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(screen.getByText(grant.id)).toBeTruthy();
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
  it('shows staff loading, empty and lookup failure states', async () => {
    mocks.get.mockReturnValue(new Promise(() => {})); mount();
    expect(screen.getByLabelText('Loading staff')).toBeTruthy(); cleanup();
    mocks.get.mockResolvedValue({ data: { data: [], meta: { total: 0, page: 1, limit: 25 } } }); mount();
    expect(await screen.findByText(/No eligible staff found/)).toBeTruthy(); cleanup();
    mocks.get.mockRejectedValue(new Error('Unavailable')); mount();
    expect(await screen.findByText(/Staff lookup failed/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Grant access' })).toBeDisabled();
  });
  it('offers only the three delegable roles and binds the school', async () => {
    mount(); await waitFor(() => expect(screen.getByRole('button', { name: 'Grant access' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
    const roles = screen.getByLabelText('Role') as HTMLSelectElement;
    expect(Array.from(roles.options).map((option) => option.value)).toEqual(['teacher', 'finance_preparer', 'finance_approver']);
    expect((screen.getByLabelText('School') as HTMLSelectElement).value).toBe(grant.organization_id);
    expect(mocks.get.mock.calls[0][0]).toBe('/staff');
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
  it('reuses the header, body intent and payload after a lost response', async () => {
    mocks.post.mockRejectedValueOnce(new Error('Lost response'));
    mount(); await issue();
    fireEvent.click(await screen.findByRole('button', { name: 'Retry same request' }));
    await screen.findByText('Access granted.');
    expect(mocks.post).toHaveBeenCalledTimes(2);
    expect(mocks.post.mock.calls[1]).toEqual(mocks.post.mock.calls[0]);
  });
  it('revokes exactly one known grant only after confirmation', async () => {
    mount(); await screen.findByRole('button', { name: 'Review revocation' });
    fireEvent.change(screen.getByLabelText(/^Grant ID/), { target: { value: grant.id } });
    fireEvent.change(screen.getByLabelText('Reason (optional)'), { target: { value: 'Duty changed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review revocation' }));
    expect(screen.getByRole('dialog', { name: 'Remove this access?' })).toBeTruthy();
    expect(mocks.post).not.toHaveBeenCalled();
    mocks.post.mockResolvedValue({ data: { ...grant, state: 'REVOKED' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revocation' }));
    await screen.findByText('Access removed. Other grants and the staff account are unchanged.');
    const [url, body, config] = mocks.post.mock.calls[0];
    expect(url).toBe(`/access/role-grants/${grant.id}/revocations`);
    expect(body.reason).toBe('Duty changed');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });
  it('retries an ambiguous revocation with the original key and reason', async () => {
    mocks.post.mockRejectedValueOnce(new Error('Lost acknowledgement'));
    mount();
    fireEvent.change(screen.getByLabelText(/^Grant ID/), { target: { value: grant.id } });
    fireEvent.change(screen.getByLabelText('Reason (optional)'), { target: { value: 'Changed duties' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review revocation' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revocation' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Retry same request' }));
    await screen.findByText('Access removed. Other grants and the staff account are unchanged.');
    expect(mocks.post.mock.calls).toHaveLength(2);
    expect(mocks.post.mock.calls[1]).toEqual(mocks.post.mock.calls[0]);
    expect(mocks.post.mock.calls[0][2].headers['Idempotency-Key']).toBe(mocks.post.mock.calls[0][1].intent_id);
  });
  it('cancels revocation without requesting elevation or sending a mutation', async () => {
    mount(); fireEvent.change(screen.getByLabelText(/^Grant ID/), { target: { value: grant.id } });
    fireEvent.click(screen.getByRole('button', { name: 'Review revocation' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(mocks.stepUp).not.toHaveBeenCalled(); expect(mocks.post).not.toHaveBeenCalled();
  });
  it('does not send an old request if the workspace unmounts during verification', async () => {
    let finish!: (value: boolean) => void;
    mocks.stepUp.mockImplementation(() => new Promise<boolean>((resolve) => { finish = resolve; }));
    mount(); await issue(); await waitFor(() => expect(mocks.stepUp).toHaveBeenCalled());
    cleanup(); await act(async () => { finish(true); });
    expect(mocks.post).not.toHaveBeenCalled();
  });
  it('does not send when purpose-bound verification is cancelled', async () => {
    mocks.stepUp.mockResolvedValue(false); mount(); await issue();
    await waitFor(() => expect(mocks.stepUp).toHaveBeenCalledWith('ROLE_GRANT'));
    expect(await screen.findByText(/verification was not completed/i)).toBeTruthy();
    expect(mocks.post).not.toHaveBeenCalled();
  });
  it.each(['teacher', 'finance', 'principal', 'platform_admin', 'school_owner'])('denies direct page access for %s', (role) => {
    mocks.role = role; mount();
    expect(screen.getByText(/not available for this account/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Grant access' })).toBeNull();
    expect(mocks.get).not.toHaveBeenCalled();
  });
});
