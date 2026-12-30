/**
 * G5.2 / INV-VERIFY-191 (learner withdrawal, US-14.5): a failed withdrawal is
 * classified by `classifyWithdrawFailure`. "Learner withdrawn" only on the
 * 2xx; no answer, an abort, a 408 or any 5xx without a known code reads "Not
 * confirmed. Confirm again to resolve the same request" (never "The
 * withdrawal did not complete") and the resend reuses the intent id and
 * Idempotency-Key; a coded 409 keeps its refusal copy. Real panel and API
 * client; only the HTTP client and the connection state are mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: true }) }));

import { WithdrawLearnerPanel } from '@/pages/enrolment-exit/WithdrawLearnerPanel';

const ENROLMENT = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const notFound = { response: { status: 404, data: { error: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' } } } };
const EXIT = { data: { exit_id: '11111111-2222-4333-8444-555555555555', enrolment_id: ENROLMENT,
  effective_at: '2026-11-09T21:00:00.000Z', reason_code: 'VOLUNTARY', reason_text: null,
  closed_memberships: [], retained_history: ['financial'], recorded_at: '2026-11-12T09:00:00.000Z' } };
const UNKNOWN = /Not confirmed\. Confirm again to resolve the same request/;
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (api.post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

async function withdraw() {
  fireEvent.change(await screen.findByLabelText(/Effective date/), { target: { value: '2026-11-10' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Withdraw learner' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm withdrawal' }));
}

describe('G5.2 withdraw learner: withdrawn only with the server receipt', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-12T09:00:00Z'));
    api.post.mockReset();
    api.get.mockReset();
    api.get.mockRejectedValue(notFound);
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after confirming is "not confirmed" and the resend reuses the intent', async (_l, failure) => {
    api.post.mockRejectedValueOnce(failure).mockResolvedValueOnce(EXIT);
    render(<WithdrawLearnerPanel enrolmentId={ENROLMENT} schoolTimeZone="Africa/Nairobi" />);
    await withdraw();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(/did not complete/)).not.toBeInTheDocument();
    expect(screen.queryByText('Learner withdrawn')).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw learner' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm withdrawal' }));
    expect(await screen.findByText('Learner withdrawn')).toBeInTheDocument();
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 keeps its refusal copy, never "not confirmed"', async () => {
    api.post.mockRejectedValueOnce(answered(409, { error: { code: 'ENROLMENT.EXIT.NOT_ACTIVE' } }));
    render(<WithdrawLearnerPanel enrolmentId={ENROLMENT} schoolTimeZone="Africa/Nairobi" />);
    await withdraw();
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0);
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
  });
});
