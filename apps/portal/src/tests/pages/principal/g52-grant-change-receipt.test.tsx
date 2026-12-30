/**
 * G5.2 / INV-VERIFY-191 (principal access grants, US-30.4/30.5): a grant
 * change reports its failure through `isUnconfirmedChange`. Driven through
 * the narrow/revoke dialog: done only on the 2xx; no answer, an abort, a 408
 * or any 5xx without a registered refusal code says "We could not confirm the
 * change" and the resend reuses the intent id and Idempotency-Key; a coded
 * 409 version conflict is a refusal and the resend is a new intent. Real
 * dialog and API client; only the HTTP client is mocked.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: (...a: unknown[]) => post(...a) } }));

import { GrantNarrowRevokeDialog } from '@/pages/principal/GrantNarrowRevokeDialog';
import type { AccessGrant } from '@/pages/principal/accessCapabilities';

const grant: AccessGrant = {
  id: 'g1', scope_kind: 'SCHOOL', organization_id: 'org-a', principal_id: 'p1',
  operations: ['attendance.mark', 'grades.read'], purposes: [], forbidden_purposes: [], delegable: false,
  mfa_condition: 'NONE', effective_from: '2026-11-01T08:00:00.000Z', effective_to: null,
  status: 'ACTIVE', version: 3, parent_grant_id: null, granted_by: 'admin-1', created_at: '2026-11-01T08:00:00.000Z',
};
const UNKNOWN = /We could not confirm the change/;
const NOT_MADE = /The change was not made/;
const answered = (status: number, data: unknown) =>
  Object.assign(new Error('answered'), { response: { status, data, headers: {} } });
const keyOf = (n: number) => (post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

function narrow() {
  const onDone = vi.fn();
  render(<GrantNarrowRevokeDialog open mode="narrow" grant={grant} onClose={vi.fn()} onDone={onDone} />);
  fireEvent.click(screen.getByLabelText(/grades\.read/));
  fireEvent.click(screen.getByRole('button', { name: 'Narrow access' }));
  return onDone;
}

describe('G5.2 principal grant change: done only with the server receipt', () => {
  beforeEach(() => post.mockReset());

  it('reports nothing done while the change awaits its 2xx', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    const onDone = narrow();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => { resolve({ data: {} }); });
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after a change is "not confirmed", never "not made", and the resend reuses the intent', async (_l, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce({ data: {} });
    const onDone = narrow();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(NOT_MADE)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Narrow access' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 version conflict is a refusal, and the resend is a new intent', async () => {
    post.mockRejectedValueOnce(answered(409, { error: { code: 'ACCESS.GRANT.VERSION_CONFLICT' } }))
      .mockResolvedValueOnce({ data: {} });
    narrow();
    expect(await screen.findByText(/changed since you opened it/)).toBeInTheDocument();
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Narrow access' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(keyOf(1)).not.toBe(keyOf(0));
  });
});
