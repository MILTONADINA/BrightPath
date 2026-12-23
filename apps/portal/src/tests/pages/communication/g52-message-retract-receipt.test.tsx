/**
 * G5.2 / INV-VERIFY-191 (announcement and message versions, feature 15):
 * every versions save reports its failure with `versionsError(err, true)`.
 * Driven through "Retract this message?" (FR-014): retracted only on the 2xx;
 * no answer, an abort, a 408 or any 5xx without a known code reads "We could
 * not confirm whether this was saved" (never "The request failed. Nothing was
 * saved.") and the retry reuses the intent id and Idempotency-Key; a coded
 * 409 keeps its refusal copy. Real dialog and API client; only the HTTP
 * client is mocked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';

const mockPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: (...a: unknown[]) => mockPost(...a) } }));

import { MessageRetractDialog } from '@/pages/communication/versions/MessageRetractDialog';
import { MSG_ID, envelope, renderWithClient } from '@/pages/communication/versions/versionsTestHarness';

const RETRACTED = envelope({ message_id: MSG_ID, retracted: true, version: 2, evidence_preserved: true,
  evidence_held: false, provider_cancellation: 'NOT_ATTEMPTED', replayed: false });
const UNKNOWN = /We could not confirm whether this was saved/;
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (mockPost.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

function retract() {
  renderWithClient(<MessageRetractDialog open messageId={MSG_ID} onClose={() => undefined} />);
  fireEvent.click(screen.getByRole('button', { name: 'Retract' }));
}

describe('G5.2 message retract: retracted only with the server receipt', () => {
  beforeEach(() => mockPost.mockReset());

  it('shows no retracted state while the retract awaits its 2xx', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    mockPost.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    retract();
    expect(await screen.findByRole('button', { name: 'Retracting...' })).toBeDisabled();
    expect(screen.queryByText('Message retracted.')).not.toBeInTheDocument();
    await act(async () => { resolve(RETRACTED); });
    expect(await screen.findByText(/Message retracted\./)).toBeInTheDocument();
  });

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after a retract is "not confirmed", never "nothing saved", and the retry reuses the intent', async (_l, failure) => {
    mockPost.mockRejectedValueOnce(failure).mockResolvedValueOnce(RETRACTED);
    retract();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(/Nothing was saved/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retract' }));
    expect(await screen.findByText(/Message retracted\./)).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledTimes(2);
    expect(mockPost.mock.calls[1][1].intent_id).toBe(mockPost.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 keeps its refusal copy, never "not confirmed"', async () => {
    const refusal = { status: 409, data: { success: false, data: null, error: { code: 'MESSAGE.VERSION.STALE_BASE', message: 'x' } } };
    mockPost.mockRejectedValueOnce(Object.assign(new Error('refused'), { response: refusal }));
    retract();
    await waitFor(() => expect(screen.getByText(/This message changed since you opened it/)).toBeInTheDocument());
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
  });
});
