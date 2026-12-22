/**
 * G5.2 / INV-VERIFY-191 (ICT support, feature 20): every ICT write classifies
 * its failure with `classifyIctWriteError`. Driven through the new-ticket
 * dialog: no closed/saved state before the 2xx; no answer, an abort, a 408 or
 * any 5xx without a known code locks the draft, says the outcome is not
 * confirmed and "Retry same request" replays the same intent id and
 * Idempotency-Key; a coded 409 is a refusal and the next submit is a new
 * intent. Real dialog, hooks and API client; only the HTTP client is mocked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { envelopeError, lostResponseError, renderWithQuery } from '@/components/ict-support/__tests__/ict-test-utils';

const mockPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn().mockResolvedValue({ data: { capabilities: [] } }), post: (...a: unknown[]) => mockPost(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u-1', tenant_id: 't-1' } }) }));
vi.mock('@/lib/utils/timezone', () => ({ useTenantTimezone: () => 'UTC' }));

import { TicketDialog } from '@/pages/support/it/TicketDialog';

const UNKNOWN = /cannot tell whether this was saved|did not confirm whether this was saved/i;
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const sent = (n: number) => {
  const [, body, config] = mockPost.mock.calls[n] as [string, { intent_id: string }, { headers: Record<string, string> }];
  return { body: body.intent_id, header: config.headers['Idempotency-Key'] };
};

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.type(screen.getByRole('textbox', { name: /title/i }), 'Printer offline');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /category/i }));
  await user.click(await screen.findByRole('option', { name: 'Hardware' }));
  await user.click(screen.getByRole('button', { name: /submit ticket/i }));
  return user;
}

describe('G5.2 ICT tickets: saved only with the server receipt', () => {
  beforeEach(() => mockPost.mockReset());

  it('stays open with no saved state while the ticket awaits its 2xx, then closes', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    mockPost.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    const onClose = vi.fn();
    renderWithQuery(<TicketDialog open onClose={onClose} />);
    await fillAndSubmit();
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => { resolve({ data: { id: 'tk-1' } }); });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it.each([
    ['a network error (no answer)', lostResponseError()],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after a submit is "not confirmed", never a refusal, and the retry reuses the intent', async (_l, failure) => {
    mockPost.mockRejectedValueOnce(failure).mockResolvedValueOnce({ data: { id: 'tk-1' } });
    const onClose = vi.fn();
    renderWithQuery(<TicketDialog open onClose={onClose} />);
    const user = await fillAndSubmit();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(/Something went wrong/)).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /title/i })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /retry same request/i }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(sent(1).body).toBe(sent(0).body);
    expect(sent(1).header).toBe(sent(0).header);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('a coded 409 is a refusal, and the next submit goes out under a new intent', async () => {
    mockPost.mockRejectedValueOnce(envelopeError(409, 'ICT.VERSION.CONFLICT', 'req-1'))
      .mockResolvedValueOnce({ data: { id: 'tk-2' } });
    renderWithQuery(<TicketDialog open onClose={vi.fn()} />);
    const user = await fillAndSubmit();
    await waitFor(() => expect(screen.getByRole('textbox', { name: /title/i })).toBeEnabled());
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /submit ticket/i }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(sent(1).body).not.toBe(sent(0).body);
  });
});
