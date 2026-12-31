/**
 * List A BP-SESSION-REVOKE-001 scope (b): the school administrator ends every
 * session of one named person through POST /security/sessions/:userId/revoke-all.
 * Absent without the operation; the caller is never offered; nothing is sent
 * before confirmation; the server's count is shown.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PrincipalSessionRevokePanel } from '@/pages/admin/role-grants/PrincipalSessionRevokePanel';
import { revokedCount, sessionRevokeAdmitted } from '@/pages/admin/role-grants/session-revoke-api';
import { emittable } from '@/tests/support/capability-stand-in';

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: mocks.get, post: mocks.post } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'actor', tenant_id: 'tenant' } }) }));

const SCHOOL = '11111111-1111-4111-8111-111111111111';
const TEACHER = '22222222-2222-4222-8222-222222222222';
const ready = (ids: string[]) => ({ status: 'ready' as const, admitted: emittable(ids), fetchedAtMs: Date.now() });

function mount() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <PrincipalSessionRevokePanel school={SCHOOL} />
  </QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.get.mockResolvedValue({ data: {
    data: [{ id: 'actor', display_name: 'Me Myself' }, { id: TEACHER, display_name: 'Synthetic Teacher' }],
    meta: { total: 2, page: 1, limit: 25, hasMore: false },
  } });
  mocks.post.mockResolvedValue({ data: { success: true, data: { count: 2 } } });
});
afterEach(cleanup);

describe('principal session revoke (BP-SESSION-REVOKE-001 scope b)', () => {
  it('is admitted only when a fresh projection admits the operation; a role label neither admits nor hides it (OWNER-GRANT-001)', () => {
    expect(sessionRevokeAdmitted(ready(['BP-SESSION-REVOKE-001']))).toBe(true);
    expect(sessionRevokeAdmitted(ready(['BP-GRANT-REVOKE-001']))).toBe(false);
    expect(sessionRevokeAdmitted(ready([]))).toBe(false);
    expect(sessionRevokeAdmitted({ ...ready(['BP-SESSION-REVOKE-001']), fetchedAtMs: 0 })).toBe(false);
  });

  it('reads the server count from a bare or enveloped body and refuses anything else', () => {
    expect(revokedCount({ count: 0 })).toBe(0);
    expect(revokedCount({ success: true, data: { count: 3 } })).toBe(3);
    expect(revokedCount({ count: '3' })).toBeNull();
    expect(revokedCount(null)).toBeNull();
  });

  it('never offers the caller and sends nothing before confirmation', async () => {
    mount();
    await waitFor(() => expect(screen.getByRole('option', { name: 'Synthetic Teacher' })).toBeTruthy());
    expect(screen.queryByRole('option', { name: 'Me Myself' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign out of all sessions' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Person to sign out/), { target: { value: TEACHER } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign out of all sessions' }));
    expect(screen.getByRole('dialog', { name: 'Sign Synthetic Teacher out everywhere?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it('revokes every session of the chosen person and shows the server count', async () => {
    mount();
    await waitFor(() => expect(screen.getByRole('option', { name: 'Synthetic Teacher' })).toBeTruthy());
    expect(mocks.get).toHaveBeenCalledWith('/access/role-grants/candidates', { params: { schoolId: SCHOOL, q: '', page: 1, limit: 25 } });
    fireEvent.change(screen.getByLabelText(/^Person to sign out/), { target: { value: TEACHER } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign out of all sessions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm sign-out' }));
    // The catalogue row declares intent idempotency, so the call carries one intent key.
    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith(`/security/sessions/${TEACHER}/revoke-all`, undefined,
      { headers: { 'Idempotency-Key': expect.stringMatching(/^[0-9a-f-]{36}$/) } }));
    expect(await screen.findByText('Sessions of Synthetic Teacher ended: 2 active sessions signed out.')).toBeTruthy();
  });

  it('shows a failure as unconfirmed, never as success', async () => {
    mocks.post.mockRejectedValue(Object.assign(new Error('x'), { response: { status: 403, data: { error: { code: 'FORBIDDEN' } } } }));
    mount();
    await waitFor(() => expect(screen.getByRole('option', { name: 'Synthetic Teacher' })).toBeTruthy());
    fireEvent.change(screen.getByLabelText(/^Person to sign out/), { target: { value: TEACHER } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign out of all sessions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm sign-out' }));
    expect(await screen.findByText(/^Sessions were not confirmed as ended\./)).toBeTruthy();
    expect(screen.queryByText(/active sessions? signed out/)).toBeNull();
  });
});
