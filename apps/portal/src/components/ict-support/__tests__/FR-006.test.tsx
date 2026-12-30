/**
 * FR-006 (BP-GLOBAL-AC-005): ICT support is online-only. The portal queues,
 * caches and replays nothing for it, and a lost response retries online under
 * the same intent. Behaviour test; written for the feature 20 portal rows.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { envelopeError, lostResponseError, renderWithQuery } from './ict-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
let online = true;

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
    patch: (...a: unknown[]) => mockPatch(...a),
  },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u-1', tenant_id: 't-1' } }) }));
vi.mock('@/lib/utils/timezone', () => ({ useTenantTimezone: () => 'UTC' }));

import { createIctTicket, createITTicket } from '@/lib/api/itSupport';
import { ICT_WRITE_OPTIONS } from '@/hooks/useITSupport';
import { TicketDialog } from '@/pages/support/it/TicketDialog';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function postedIntent(callIndex: number) {
  const [, body, config] = mockPost.mock.calls[callIndex] as [string, { intent_id: string }, { headers: Record<string, string> }];
  return { body: body.intent_id, header: config.headers['Idempotency-Key'] };
}

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.type(screen.getByRole('textbox', { name: /title/i }), 'Printer offline');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /category/i }));
  await user.click(await screen.findByRole('option', { name: 'Hardware' }));
  await user.click(screen.getByRole('button', { name: /submit ticket/i }));
  return user;
}

describe('feature 20 BP-GLOBAL-AC-005 FR-006 ICT support is online-only with one intent per user action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    online = true;
    mockGet.mockResolvedValue({ data: { capabilities: [] } });
    mockPost.mockResolvedValue({ data: { id: 'tk-1' } });
  });

  it('sends the same intent id as the Idempotency-Key header and the body intent_id', async () => {
    await createIctTicket({ title: 'A', category: 'other', priority: 'low' }, 'intent-fixed');
    const { body, header } = postedIntent(0);
    expect(body).toBe('intent-fixed');
    expect(header).toBe('intent-fixed');
  });

  it('gives the help-button path a fresh well-formed intent per submit', async () => {
    await createITTicket('t-1', { title: 'Help', category: 'billing', priority: 'normal' });
    await createITTicket('t-1', { title: 'Help', category: 'billing', priority: 'normal' });
    const first = postedIntent(0);
    const second = postedIntent(1);
    expect(first.body).toMatch(UUID);
    expect(first.header).toBe(first.body);
    expect(second.body).not.toBe(first.body);
    // Unknown free-form categories are narrowed to the closed vocabulary.
    expect((mockPost.mock.calls[0][1] as { category: string }).category).toBe('other');
  });

  it('never retries or pauses a write for later replay', () => {
    expect(ICT_WRITE_OPTIONS.retry).toBe(false);
    expect(ICT_WRITE_OPTIONS.networkMode).toBe('always');
  });

  it('after a lost response, locks the draft and retries online under the same intent', async () => {
    mockPost.mockRejectedValueOnce(lostResponseError()).mockResolvedValueOnce({ data: { id: 'tk-1' } });
    const onClose = vi.fn();
    renderWithQuery(<TicketDialog open onClose={onClose} />);
    const user = await fillAndSubmit();

    expect(await screen.findByText(/cannot tell whether this was saved/i)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /title/i })).toBeDisabled();
    expect(mockPost).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /retry same request/i }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(postedIntent(1).body).toBe(postedIntent(0).body);
    expect(postedIntent(1).header).toBe(postedIntent(0).header);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('starts a new intent after a definite refusal (no effect happened)', async () => {
    mockPost
      .mockRejectedValueOnce(envelopeError(400, 'VALIDATION.FAILED', 'req-9', { errors: { validation: ['title must be shorter'] } }))
      .mockResolvedValueOnce({ data: { id: 'tk-2' } });
    renderWithQuery(<TicketDialog open onClose={vi.fn()} />);
    const user = await fillAndSubmit();
    expect(await screen.findByText('title must be shorter')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /submit ticket/i }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(postedIntent(1).body).not.toBe(postedIntent(0).body);
  });

  it('offline: nothing is sent, nothing is stored, and reconnecting replays nothing', async () => {
    online = false;
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const idbOpen = typeof indexedDB !== 'undefined' ? vi.spyOn(indexedDB, 'open') : null;
    const { rerender, client } = renderWithQuery(<TicketDialog open onClose={vi.fn()} />);

    expect(screen.getByText(/cannot be sent until you are back online/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /submit ticket/i })).toBeDisabled();

    online = true;
    rerender(
      <QueryClientProvider client={client}>
        <TicketDialog open onClose={vi.fn()} />
      </QueryClientProvider>,
    );
    await new Promise((r) => setTimeout(r, 20));

    expect(mockPost).not.toHaveBeenCalled();
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(setItem).not.toHaveBeenCalled();
    if (idbOpen) expect(idbOpen).not.toHaveBeenCalled();
  });
});
