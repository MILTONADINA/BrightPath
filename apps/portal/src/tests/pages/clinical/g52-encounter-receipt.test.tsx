/**
 * G5.2 / INV-VERIFY-191 (clinical, feature 07): every clinical write throws
 * `toClinicalWriteError`. Driven through "Record visit": the dialog closes
 * only on the 2xx; no answer, an abort, a 408 or any 5xx without a known code
 * is "Not confirmed" with Retry, which replays the same intent id and
 * Idempotency-Key; a coded 409 is a refusal and the next save is a new intent.
 * Real dialog, hook and API client; only the HTTP client is mocked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import EncounterRecordDialog from '@/pages/clinical/encounters/EncounterRecordDialog';

const LEARNER = '22222222-2222-4222-8222-222222222222';
const SAVED = { data: { id: 'enc-1', student_id: LEARNER, version: 1 } };
const UNKNOWN = /Not confirmed\. We could not tell whether this was saved/;
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

function open() {
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EncounterRecordDialog open onClose={onClose} />
    </QueryClientProvider>,
  );
  return onClose;
}
function record() {
  fireEvent.change(screen.getByLabelText(/Learner record ID/), { target: { value: LEARNER } });
  fireEvent.change(screen.getByLabelText(/Visit date/), { target: { value: '2026-12-18' } });
  fireEvent.change(screen.getByLabelText(/Reason for visit/), { target: { value: 'Headache' } });
  fireEvent.mouseDown(screen.getByLabelText(/^Status/));
  fireEvent.click(within(screen.getByRole('listbox')).getAllByRole('option')[0]);
  fireEvent.submit(screen.getByLabelText(/Learner record ID/).closest('form') as HTMLFormElement);
}

describe('G5.2 clinical encounter: recorded only with the server receipt', () => {
  beforeEach(() => post.mockReset());

  it('stays open while the visit awaits its 2xx, then closes on the receipt', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    const onClose = open();
    record();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => { resolve(SAVED); });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after a save is "not confirmed", never a refusal, and Retry reuses the intent', async (_l, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce(SAVED);
    const onClose = open();
    record();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(/Something went wrong/)).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 is a refusal without Retry, and the next save goes out under a new intent', async () => {
    post.mockRejectedValueOnce(answered(409, { error: { code: 'CONFLICT' } })).mockResolvedValueOnce(SAVED);
    open();
    record();
    expect(await screen.findByText(/changed since you opened it/)).toBeInTheDocument();
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    fireEvent.submit(screen.getByLabelText(/Learner record ID/).closest('form') as HTMLFormElement);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(keyOf(1)).not.toBe(keyOf(0));
  });
});
