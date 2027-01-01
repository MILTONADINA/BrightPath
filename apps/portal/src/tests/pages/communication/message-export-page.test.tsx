/**
 * features/feature-52 FR-004 screen: the conversation is picked, a lost answer
 * and an undone edit keep the intent, only another person is offered Approve.
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-a' }),
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: state.post } }));

import MessageExportPage from '@/pages/communication/message-export/MessageExportPage';

const page = (items: unknown[]) => ({ data: { items, total: items.length, next_cursor: null } });
const row = (id: string, mine: boolean, over = {}) => ({
  id, audience_ref: 'aud-1', reason: `reason of ${id}`, state: 'REQUESTED', version: 1, mine, ...over,
});

describe('FR-004 message export screen', () => {
  it('asks with one intent per content and approves only another person', async () => {
    state.get.mockImplementation(async (url: string) =>
      url.endsWith('/audiences')
        ? page([{ id: 'aud-1', purpose: 'guardian_messaging', conversation_title: 'Class 4' }])
        : page([row('own', true), row('theirs', false)]),
    );
    state.post.mockRejectedValue({ response: { data: { code: 'COMM_EXPORT_CUSTODY_UNDECIDED' } } });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MessageExportPage />
      </QueryClientProvider>,
    );

    await userEvent.click(await screen.findByRole('combobox', { name: /conversation/i }));
    await userEvent.click(await screen.findByRole('option', { name: /Class 4/ }));
    const reason = screen.getByRole('textbox', { name: /reason/i });
    const ask = screen.getByRole('button', { name: 'Ask for export' });
    await userEvent.type(reason, 'Safeguarding review');
    await userEvent.click(ask);
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    await userEvent.type(reason, '!');
    await userEvent.type(reason, '{Backspace}');
    await userEvent.click(ask);
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(2));
    expect(state.post.mock.calls[1][1].intent_id).toBe(state.post.mock.calls[0][1].intent_id);

    expect(screen.getAllByRole('button', { name: 'Approve' })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(state.post).toHaveBeenLastCalledWith('/communication/message-exports/theirs/approve', {
        organization_id: 'school-a',
        version: 1,
      }),
    );
    expect(await screen.findAllByText(/Nothing was exported/)).not.toHaveLength(0);
  });
});
