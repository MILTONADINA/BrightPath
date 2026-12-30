/**
 * G5.2 / INV-VERIFY-191 (boarding custody, feature 06): every custody save
 * classifies its failure with `classifyCustodyError`. Driven through the
 * occupancy observation dialog: saved only on the 2xx; no answer, an abort, a
 * 408 or any 5xx (coded or not) is "not confirmed" and the retry reuses the
 * intent id and Idempotency-Key; a coded 409 is a refusal, never "not
 * confirmed". Real dialog, hook and API client; only the HTTP client is mocked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post } }));

import { ObservationDialog } from '@/components/boarding/custody/ObservationDialog';

const UNKNOWN = /It may or may not have been saved/;
const REFUSED = 'This could not be saved. Check the details and try again.';
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

function observe() {
  const onSaved = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <MemoryRouter>
        <ObservationDialog learnerId="l-1" learnerLabel="Amina" online onClose={vi.fn()} onSaved={onSaved} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByLabelText('Present (observed)'));
  fireEvent.change(screen.getByLabelText(/^Where/), { target: { value: 'Hall A, room 3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save observation' }));
  return onSaved;
}

describe('G5.2 custody observation: saved only with the server receipt', () => {
  beforeEach(() => post.mockReset());

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a coded 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a coded 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s is "not confirmed", never a refusal, and the retry reuses the intent', async (_l, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce({ data: { id: 'o-1' } });
    const onSaved = observe();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(REFUSED)).not.toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save observation' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 is a refusal, never "not confirmed"', async () => {
    post.mockRejectedValueOnce(answered(409, { error: { code: 'BOARDING.CUSTODY.CONFLICT' } }));
    observe();
    expect(await screen.findByText(REFUSED)).toBeInTheDocument();
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
  });
});
