/**
 * G5.2 / checklist Gate 5 (finance corrections): the correction prepare screen
 * (/finance/adjustments/corrections, POST /finance/corrections) shows a
 * correction only after the server's 2xx. A lost response or a 5xx is "Result
 * unknown" (it may have been recorded), and the retry reuses the same
 * intent id as the Idempotency-Key. Closing and reopening the tab never shows
 * an unsent correction as recorded. Real page and finance client; only the
 * HTTP client is mocked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import CorrectionsPage from '@/pages/finance/adjustments/CorrectionsPage';
import { IDS, correction, settlement } from '@/tests/features/feature-18/fr-007-fixtures';

import { WithQueries, chooseSource, listedSources, sourceField } from '@/tests/support/correction-source';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));

const networkDrop = { message: 'Network Error' };
const badGateway = { response: { status: 502, headers: {}, data: {} } };
const requestTimeout = { response: { status: 408, headers: {}, data: { error: { code: 'REQUEST_TIMEOUT' } } } };

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

const keyOf = (call: unknown[]) =>
  (call[2] as { headers: Record<string, string> }).headers['Idempotency-Key'];
const page = () => render(<WithQueries><CorrectionsPage /></WithQueries>, { wrapper: MemoryRouter });
const recordHeading = () => screen.queryByRole('heading', { name: 'Correction' });

async function loadSourceAndPrepare(user: ReturnType<typeof userEvent.setup>) {
  await chooseSource();
  http.get.mockResolvedValueOnce({ data: settlement });
  await user.click(screen.getByRole('button', { name: 'Load source' }));
  await screen.findByRole('form', { name: 'Prepare correction' });
  await user.selectOptions(screen.getByLabelText(/^Kind of correction/), 'refund');
  await user.type(screen.getByLabelText(/^Amount/), '200.00');
  await user.type(screen.getByLabelText(/^Base version/), '0');
  await user.type(screen.getByLabelText(/^Reason/), 'Duplicate receipt');
  await user.type(screen.getByLabelText(/^Evidence reference/), 'FORM-17');
  await user.click(screen.getByRole('button', { name: 'Send for approval' }));
}

describe('G5.2 finance correction: recorded only with the server receipt', () => {
  beforeEach(() => {
    Object.values(http).forEach((fn) => fn.mockReset());
    http.get.mockResolvedValue({ data: listedSources() });
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => true });
  });

  it('shows no correction state while the POST awaits its 2xx, then the server record', async () => {
    const user = userEvent.setup();
    const reply = deferred<{ data: ReturnType<typeof correction> }>();
    page();
    http.post.mockReturnValueOnce(reply.promise);
    await loadSourceAndPrepare(user);

    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    expect(recordHeading()).toBeNull();
    expect(screen.queryByText(IDS.correction)).toBeNull();
    expect(screen.queryByText(/Result unknown/)).toBeNull();

    await act(async () => {
      reply.resolve({ data: correction('pending_approval') });
    });
    expect(await screen.findByRole('heading', { name: 'Correction' })).toBeInTheDocument();
    expect(screen.getByText(IDS.correction)).toBeInTheDocument();
  });

  it.each([
    ['a network drop with no response', networkDrop],
    ['a 502 from the gateway', badGateway],
    ['a coded 408 request timeout', requestTimeout],
  ])(
    '%s is "Result unknown" (may have been recorded) and the retry reuses the same intent',
    async (_label, failure) => {
      const user = userEvent.setup();
      page();
      http.post
        .mockRejectedValueOnce(failure)
        .mockResolvedValueOnce({ data: correction('pending_approval') });
      await loadSourceAndPrepare(user);

      expect(await screen.findByText('Result unknown')).toBeInTheDocument();
      expect(recordHeading()).toBeNull();

      await user.click(screen.getByRole('button', { name: 'Try again with the same details' }));
      expect(await screen.findByRole('heading', { name: 'Correction' })).toBeInTheDocument();
      expect(http.post).toHaveBeenCalledTimes(2);
      expect(keyOf(http.post.mock.calls[1])).toBe(keyOf(http.post.mock.calls[0]));
      expect(http.post.mock.calls[1][1].intent_id).toBe(http.post.mock.calls[0][1].intent_id);
      expect(keyOf(http.post.mock.calls[0])).toBe(http.post.mock.calls[0][1].intent_id);
    }
  );

  it('a tab loss while the correction is in flight never comes back as recorded', async () => {
    const user = userEvent.setup();
    const reply = deferred<{ data: ReturnType<typeof correction> }>();
    http.post.mockReturnValueOnce(reply.promise);
    const first = page();
    await loadSourceAndPrepare(user);
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));

    first.unmount(); // the tab closes or reloads while the response is in flight
    await act(async () => {
      reply.resolve({ data: correction('pending_approval') });
    });

    page();
    expect(recordHeading()).toBeNull();
    expect(screen.queryByText(/Result unknown/)).toBeNull();
    expect(sourceField()).toHaveValue('');
    expect(screen.queryByRole('form', { name: 'Prepare correction' })).toBeNull();
  });
});
