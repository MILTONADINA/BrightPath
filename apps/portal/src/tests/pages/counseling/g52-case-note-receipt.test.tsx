/**
 * G5.2 / INV-VERIFY-191 (counseling, feature 10): every counseling write
 * reports its failure through `counselingSaveText`. Driven through the case
 * notes tab (BP-COUNSEL-CASE-NOTE-AC-001): no new version before the 2xx; no
 * answer, an abort, a 408 or any 5xx without a known code says "We could not
 * confirm whether this was saved" (never "Nothing was changed") and the retry
 * reuses the intent id and Idempotency-Key; a coded 409 is a refusal. Real
 * tab, hooks and API client; only the HTTP client is mocked.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post, put: vi.fn(), delete: vi.fn() } }));

import NotesTab from '@/pages/counseling/workspace/NotesTab';

const CASE_ID = '60000000-0000-4000-8000-000000000001';
const V1 = { id: '80000000-0000-4000-8000-000000000001', version: 1, prev_version_id: null,
  author_principal_id: '70000000-0000-4000-8000-000000000007', body: 'Original wording', created_at: '2026-11-10T08:00:00.000Z' };
const V2 = { ...V1, id: '80000000-0000-4000-8000-000000000002', version: 2, prev_version_id: V1.id, body: 'Amended wording' };
const UNKNOWN = /We could not confirm whether this was saved/;
const NOTHING = /Nothing was changed/;
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];
const bodyOf = (n: number) => post.mock.calls[n][1] as Record<string, unknown>;

async function amend() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><NotesTab caseId={CASE_ID} /></MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.change(await screen.findByLabelText(/Amend note/), { target: { value: 'Amended wording' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save amendment' }));
}

describe('G5.2 counseling case note: saved only with the server receipt', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
    get.mockResolvedValue({ data: { items: [V1], next_cursor: null } });
  });

  it('adds no version while the amendment awaits its 2xx', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    await amend();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Save amendment' })).toBeDisabled();
    expect(screen.queryByText(/Version 2 by/)).not.toBeInTheDocument();
    get.mockResolvedValue({ data: { items: [V2, V1], next_cursor: null } });
    await act(async () => { resolve({ data: V2 }); });
    expect(await screen.findByText(/Version 2 by/)).toBeInTheDocument();
  });

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { code: 'REQUEST_TIMEOUT' })],
    ['a coded 500', answered(500, { code: 'INTERNAL_ERROR' })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { code: 'SERVICE_UNAVAILABLE' })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after a save says "not confirmed", never "nothing changed", and the retry reuses the intent', async (_l, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce({ data: V2 });
    await amend();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(NOTHING)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save amendment' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(bodyOf(1).intent_id).toBe(bodyOf(0).intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 is a refusal, never "not confirmed"', async () => {
    post.mockRejectedValueOnce(answered(409, { code: 'COUNSELING.NOTE.VERSION_CONFLICT' }));
    await amend();
    expect(await screen.findByText(/The note changed since you opened it/)).toBeInTheDocument();
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
  });
});
