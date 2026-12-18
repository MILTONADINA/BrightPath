/**
 * G5.2 / INV-VERIFY-191 (principal staff exit, FR-017): scheduling an exit
 * reports its failure through `isUnconfirmedChange`. Navigates to the exit
 * only on the 2xx; no answer, an abort, a 408 or any 5xx without a registered
 * refusal code says "We could not confirm the exit" and the resend reuses the
 * intent id and Idempotency-Key; a coded 409 is a refusal and the resend is a
 * new intent. Real page and API client; only the HTTP client, the session and
 * the connection state are mocked.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: (...a: unknown[]) => post(...a) } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'org-a' }) }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import ExitChecklist from '@/pages/principal/ExitChecklist';

const PRINCIPAL = '22222222-2222-4222-8222-222222222222';
const UNKNOWN = /We could not confirm the exit/;
const answered = (status: number, data: unknown) =>
  Object.assign(new Error('answered'), { response: { status, data, headers: {} } });
const exits = () => post.mock.calls.filter((c) => c[0] === '/access/exits');
const keyOf = (n: number) => (exits()[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

async function schedule() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/principal/access/exits/new']}>
        <Routes>
          <Route path="/principal/access/exits/:exitId" element={<ExitChecklist />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.change(await screen.findByLabelText(/Person leaving/), { target: { value: PRINCIPAL } });
  fireEvent.change(screen.getByLabelText(/Exit takes effect/), { target: { value: '2027-01-10T08:00' } });
  fireEvent.click(screen.getByRole('button', { name: 'Schedule exit' }));
}

function backend(...exitAnswers: Array<() => Promise<unknown>>) {
  post.mockImplementation((url: string) => {
    if (url === '/access/permissions/check') return Promise.resolve({ data: { allowed: true } });
    const next = exitAnswers.shift();
    return next ? next() : Promise.resolve({ data: { fence: { id: 'fence-1' } } });
  });
}

describe('G5.2 principal exit schedule: scheduled only with the server receipt', () => {
  beforeEach(() => post.mockReset());

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after scheduling is "not confirmed" and the resend reuses the intent', async (_l, failure) => {
    backend(() => Promise.reject(failure));
    await schedule();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Schedule exit' }));
    await waitFor(() => expect(exits()).toHaveLength(2));
    expect(exits()[1][1].intent_id).toBe(exits()[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 is a refusal, and the resend is a new intent', async () => {
    backend(() => Promise.reject(answered(409, { error: { code: 'ACCESS.EXIT.ALREADY_SCHEDULED' } })));
    await schedule();
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Schedule exit' }));
    await waitFor(() => expect(exits()).toHaveLength(2));
    expect(keyOf(1)).not.toBe(keyOf(0));
  });
});
