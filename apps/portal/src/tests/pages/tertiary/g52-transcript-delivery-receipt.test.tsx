/**
 * G5.2 / INV-VERIFY-191 (tertiary transcripts): every transcript save shows
 * its failure with `classifyTranscriptSaveError`. Driven through "Record
 * delivery" (FR-017): recorded only on the 2xx; no answer, an abort, a 408 or
 * any 5xx without a registered code (including a bare 503, which a read shows
 * as "not configured") is "Not confirmed" and the retry reuses the intent id
 * and Idempotency-Key; a coded 409 keeps its refusal copy. Real dialog, hooks
 * and API client; only the HTTP client and the session are mocked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));

import { TranscriptDeliveryDialog } from '@/pages/tertiary/transcripts/TranscriptDeliveryDialog';
import { QUEUE_ROW, renderWithQuery } from '@/pages/tertiary/transcripts/transcript-test-utils';

const SELECTION = { id: 's1', request_id: QUEUE_ROW.id, purpose_code: 'scholarship', recipient_id: 'fund-x',
  transcript_type: 'official' as const, selected_at: '2026-06-01T00:00:00.000Z' };
const DELIVERY = { id: 'd1', request_id: QUEUE_ROW.id, purpose_code: 'scholarship', recipient_id: 'fund-x',
  delivered_at: '2026-06-02T12:00:00.000Z', claim: 'delivery_only' as const, outcome_status: 'not_evidenced' as const };
const UNKNOWN = /We could not confirm whether this was saved/;
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (api.post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

function record() {
  const onRecorded = vi.fn();
  renderWithQuery(
    <TranscriptDeliveryDialog open requestId={QUEUE_ROW.id} selection={SELECTION} disabled={false}
      onClose={vi.fn()} onRecorded={onRecorded} />,
  );
  fireEvent.change(screen.getByLabelText(/Delivered at/), { target: { value: '2026-06-02T12:00' } });
  fireEvent.click(screen.getByRole('button', { name: 'Record delivery' }));
  return onRecorded;
}

describe('G5.2 transcript delivery: recorded only with the server receipt', () => {
  beforeEach(() => api.post.mockReset());

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a bare 503', answered(503, '')],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after recording is "not confirmed" and the retry reuses the intent', async (_l, failure) => {
    api.post.mockRejectedValueOnce(failure).mockResolvedValueOnce({ data: DELIVERY });
    const onRecorded = record();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(/not configured|Something went wrong/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Record delivery' }));
    await waitFor(() => expect(onRecorded).toHaveBeenCalledWith(DELIVERY));
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 keeps its refusal copy, never "not confirmed"', async () => {
    api.post.mockRejectedValueOnce(answered(409, { error: { code: 'TRANSCRIPT.ISSUANCE.CONCURRENT' } }));
    record();
    expect(await screen.findByText(/Someone else changed this request/)).toBeInTheDocument();
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
  });
});
