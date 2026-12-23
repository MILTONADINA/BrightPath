/**
 * G5.2 / INV-VERIFY-191 (alumni mentorship, FR-006 "Report a concern"): every
 * mentorship save runs through `useMentorshipIntent`. No raised state before
 * the 2xx; no answer, an abort, a 408 or any 5xx without a known code is
 * "We could not confirm whether your report was received" and "Check status"
 * replays the same intent id and Idempotency-Key, never reported to the page
 * as a refusal; a coded 409 is a refusal and the next report is a new intent.
 * Real dialog, hook and API client; only the HTTP client is mocked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post } }));

import MentorshipConcernDialog from '@/pages/alumni/mentorship/MentorshipConcernDialog';

const RAISED = { data: { id: 'c-1', routed_to: 'SAFEGUARDING', state: 'OPEN' } };
const UNKNOWN = /We could not confirm whether your report was received/;
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

function open() {
  const onRaised = vi.fn();
  const onError = vi.fn();
  render(<MentorshipConcernDialog relationshipId="rel-1" unavailableReason={null} onClose={vi.fn()}
    onRaised={onRaised} onError={onError} />);
  return { onRaised, onError };
}
function report() {
  fireEvent.mouseDown(screen.getByLabelText(/What is the concern about/));
  fireEvent.click(within(screen.getByRole('listbox')).getByText('Safety'));
  fireEvent.change(screen.getByLabelText(/Describe what happened/), { target: { value: 'Asked to meet off-site' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send to safeguarding' }));
}

describe('G5.2 mentorship concern: raised only with the server receipt', () => {
  beforeEach(() => post.mockReset());

  it('reports nothing raised while the report awaits its 2xx, then the server receipt', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    const { onRaised } = open();
    report();
    expect(await screen.findByText('Sending your report.')).toBeInTheDocument();
    expect(onRaised).not.toHaveBeenCalled();
    await act(async () => { resolve(RAISED); });
    await waitFor(() => expect(onRaised).toHaveBeenCalledWith({ id: 'c-1', routed_to: 'SAFEGUARDING', state: 'OPEN' }));
  });

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after a report is "not confirmed", never a refusal, and Check status reuses the intent', async (_l, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce(RAISED);
    const { onRaised, onError } = open();
    report();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(onError).not.toHaveBeenCalled();
    expect(onRaised).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Check status' }));
    await waitFor(() => expect(onRaised).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 is a refusal, and the next report goes out under a new intent', async () => {
    post.mockRejectedValueOnce(answered(409, { error: { code: 'MENTORSHIP.RELATIONSHIP_INACTIVE' } }))
      .mockResolvedValueOnce(RAISED);
    const { onError } = open();
    report();
    await waitFor(() => expect(onError).toHaveBeenCalledWith({ kind: 'inactive', code: 'MENTORSHIP.RELATIONSHIP_INACTIVE' }));
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send to safeguarding' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(keyOf(1)).not.toBe(keyOf(0));
  });
});
