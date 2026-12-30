/**
 * G5.2 / INV-VERIFY-191 (communication safety, feature 09): every save in
 * this family shows its failure through `MutationError` (`saveErrorMessage`).
 * Driven through "Block this person?" (US-09.1): blocked only on the 2xx; no
 * answer, an abort, a 408 or any 5xx without a known code says "We could not
 * confirm whether this was saved" (never "You are offline. Nothing was
 * saved.") and the retry reuses the intent id and Idempotency-Key; a coded
 * refusal keeps its message. Real dialog, hooks and API client; only the
 * HTTP client is mocked.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post } }));

import { BlockUserDialog } from '@/components/communication-safety/BlockUserDialog';

const BLOCK = { data: { id: 'b-1', blockee_id: 'u-2', state: 'ACTIVE' } };
const UNKNOWN = /We could not confirm whether this was saved/;
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

function block() {
  const onBlocked = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <BlockUserDialog open onClose={vi.fn()} blockeeId="u-2" onBlocked={onBlocked} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Block' }));
  return onBlocked;
}

describe('G5.2 block user: blocked only with the server receipt', () => {
  beforeEach(() => {
    post.mockReset();
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
  });

  it('reports nothing blocked while the block awaits its 2xx', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    const onBlocked = block();
    expect(await screen.findByRole('button', { name: 'Blocking…' })).toBeDisabled();
    expect(onBlocked).not.toHaveBeenCalled();
    await act(async () => { resolve(BLOCK); });
    await waitFor(() => expect(onBlocked).toHaveBeenCalled());
  });

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after a block is "not confirmed", never "nothing saved", and the retry reuses the intent', async (_l, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce(BLOCK);
    const onBlocked = block();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(/Nothing was saved|Something went wrong/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Block' }));
    await waitFor(() => expect(onBlocked).toHaveBeenCalled());
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 keeps its refusal message, never "not confirmed"', async () => {
    post.mockRejectedValueOnce(answered(409, { error: { code: 'MESSAGE_RECIPIENT_UNAVAILABLE' } }));
    block();
    expect(await screen.findByText('This person cannot be messaged.')).toBeInTheDocument();
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
  });
});
