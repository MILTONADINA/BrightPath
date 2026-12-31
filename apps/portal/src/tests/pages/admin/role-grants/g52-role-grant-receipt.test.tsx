/**
 * G5.2 / INV-VERIFY-191 (role grants, BP-GRANT-ISSUE-001): "Access granted."
 * only after the server's 2xx. No answer, an abort, a 408 or any 5xx (even
 * one whose body carries a refusal code) is "outcome could not be confirmed":
 * the frozen request is kept and the retry reuses its intent id and
 * Idempotency-Key, and no corrected request is offered. A coded 409 is a
 * refusal and a new grant goes out under a new intent. Real page, hooks and
 * API client; only the HTTP client, the session and the projection are mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StepUpProvider } from '@/components/web-session/useStepUp';
import RoleGrantsPage from '@/pages/admin/role-grants/RoleGrantsPage';
import { emittable } from '@/tests/support/capability-stand-in';

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: mocks.get, post: mocks.post } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({
  roles: [{ role: 'school_admin' }], profile: { id: 'actor', tenant_id: 'tenant' },
  getCurrentOrganizationId: () => '11111111-1111-4111-8111-111111111111',
}) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', fetchedAtMs: Date.now(),
    admitted: emittable(['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001']) }),
}));

const PRINCIPAL = '22222222-2222-4222-8222-222222222222';
const GRANT = { id: '33333333-3333-4333-8333-333333333333', principal_id: PRINCIPAL, state: 'ACTIVE' };
const SAVED = 'Access granted.';
const UNKNOWN = /The outcome could not be confirmed/;

const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (mocks.post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

function mount() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <StepUpProvider><RoleGrantsPage /></StepUpProvider>
  </QueryClientProvider>);
}
async function issue() {
  await waitFor(() => expect(screen.getByRole('button', { name: 'Grant access' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
  fireEvent.change(screen.getByLabelText(/^Staff member/), { target: { value: PRINCIPAL } });
  fireEvent.change(screen.getByLabelText(/^Effective start/), { target: { value: '2026-12-01T08:00' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm grant' }));
}

describe('G5.2 role grants: granted only with the server receipt', () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.post.mockReset();
    mocks.get.mockImplementation(async (url: string) => ({ data: url === '/access/role-grants/candidates'
      ? { data: [{ id: PRINCIPAL, display_name: 'Maria Teacher' }], meta: { total: 1, page: 1, limit: 25, hasMore: false } }
      : { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } } }));
  });
  afterEach(() => cleanup());

  it('shows no granted state while the grant awaits its 2xx, then the server outcome', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    mocks.post.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    mount();
    await issue();
    expect(await screen.findByText('Verifying and sending access change…')).toBeInTheDocument();
    expect(screen.queryByText(SAVED)).not.toBeInTheDocument();
    await act(async () => { resolve({ data: GRANT }); });
    expect(await screen.findByText(SAVED)).toBeInTheDocument();
  });

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known refusal code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
    ['a 500 whose body carries a refusal code', answered(500, { error: { code: 'ACCESS.GRANT.DUPLICATE' } })],
  ])('%s after a grant is "not confirmed", never a refusal, and the retry reuses the intent', async (_l, failure) => {
    mocks.post.mockRejectedValueOnce(failure).mockResolvedValueOnce({ data: GRANT });
    mount();
    await issue();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(/already has this role/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start a corrected request' })).not.toBeInTheDocument();
    expect(screen.queryByText(SAVED)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry same request' }));
    expect(await screen.findByText(SAVED)).toBeInTheDocument();
    expect(mocks.post).toHaveBeenCalledTimes(2);
    expect(mocks.post.mock.calls[1][1].intent_id).toBe(mocks.post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 is a refusal, and the corrected grant goes out under a new intent', async () => {
    mocks.post.mockRejectedValueOnce(answered(409, { error: { code: 'ACCESS.GRANT.DUPLICATE' } }))
      .mockResolvedValueOnce({ data: GRANT });
    mount();
    await issue();
    expect(await screen.findByText(/already has this role at this school/)).toBeInTheDocument();
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start a corrected request' }));
    await issue();
    expect(await screen.findByText(SAVED)).toBeInTheDocument();
    expect(keyOf(1)).not.toBe(keyOf(0));
  });
});
