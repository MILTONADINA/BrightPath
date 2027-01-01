/**
 * features/feature-09 FR-023 (/communication/send): references are picked from
 * the server's lists, the exclusions are shown before the send, one intent id
 * stays with one content, and another school's list is never shown.
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ school: 'school-a', get: vi.fn(), post: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => state.school }),
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: state.post } }));

import DispatchSendPage from '@/pages/communication/dispatch/DispatchSendPage';

const answers = (url: string, school: string) => {
  const page = (items: unknown[]) => ({ items, total: items.length, next_cursor: null });
  if (url.endsWith('/audiences')) {
    return page([
      { id: 'aud-1', conversation_title: `Parents of ${school}`, purpose: 'guardian_messaging', locale: 'en', version: 1, member_count: 3 },
    ]);
  }
  if (url.endsWith('/messages')) {
    return page([
      { id: 'msg-1', excerpt: 'Sports day', written_at: null },
      { id: 'msg-2', excerpt: 'Fees notice', written_at: null },
    ]);
  }
  if (url.endsWith('/preview')) {
    return {
      body: 'The words', reviewed_digest: 'd'.repeat(64), members: 3, will_receive: 2,
      will_not_receive: 1, reasons: { no_sms_consent: 1, blocked: 0 },
    };
  }
  return page([
    { dispatch_ref: `sent-${school}`, purpose: 'guardian_messaging', sent_at: '2027-01-01T08:00:00Z', recipients: { pending: 0, accepted: 2, failed: 0, suppressed: 1, indeterminate: 0 } },
  ]);
};

const tree = (client: QueryClient) => (
  <QueryClientProvider client={client}>
    <MemoryRouter>
      <DispatchSendPage />
    </MemoryRouter>
  </QueryClientProvider>
);

async function pick(label: RegExp, option: RegExp) {
  await userEvent.click(await screen.findByRole('combobox', { name: label }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
  state.school = 'school-a';
  state.post.mockReset();
  state.get.mockReset();
  state.get.mockImplementation(async (url: string, config: { params: { organization_id: string } }) => ({
    data: answers(url, config.params.organization_id),
  }));
});

describe('FR-023 send screen', () => {
  it('shows who will not receive it, sends the reviewed words and keeps one intent per content', async () => {
    state.post.mockRejectedValue(new Error('answer lost'));
    render(tree(new QueryClient()));

    await pick(/audience/i, /Parents of school-a/);
    await pick(/message to send/i, /Sports day/);
    expect(await screen.findByText(/2 of 3 will receive it/)).toBeInTheDocument();
    expect(screen.getByText('1: no consent to text messages')).toBeInTheDocument();
    expect(screen.queryByText(/blocked/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText(/Not confirmed/);
    // Leave the message and come back: the same content keeps its intent.
    await pick(/message to send/i, /Fees notice/);
    await pick(/message to send/i, /Sports day/);
    await userEvent.click(await screen.findByRole('button', { name: 'Send' }));

    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(2));
    const [first, second] = state.post.mock.calls.map((call) => call[1]);
    expect(first).toMatchObject({ message_ref: 'msg-1', audience_ref: 'aud-1', reviewed_digest: 'd'.repeat(64) });
    expect(second.intent_id).toBe(first.intent_id);
  });

  it('says nothing was sent when the words changed after the preview', async () => {
    state.post.mockRejectedValue({ response: { status: 409, data: { code: 'COMM_DISPATCH_CONTENT_CHANGED' } } });
    render(tree(new QueryClient()));
    await pick(/audience/i, /Parents of school-a/);
    await pick(/message to send/i, /Fees notice/);
    await userEvent.click(await screen.findByRole('button', { name: 'Send' }));
    await waitFor(() =>
      expect(state.get.mock.calls.filter(([url]) => String(url).endsWith('/preview')).length).toBe(2),
    );
  });

  it('lists the sends with their state and drops everything when the school changes', async () => {
    const client = new QueryClient();
    const view = render(tree(client));
    expect(await screen.findByRole('link', { name: /guardian messaging/ })).toHaveAttribute(
      'href',
      '/communication/dispatches/sent-school-a',
    );
    expect(screen.getByText('2 sent, 1 not sent')).toBeInTheDocument();
    await pick(/audience/i, /Parents of school-a/);

    state.school = 'school-b';
    view.rerender(tree(client));
    await waitFor(() =>
      expect(screen.getByRole('link', { name: /guardian messaging/ })).toHaveAttribute(
        'href',
        '/communication/dispatches/sent-school-b',
      ),
    );
    expect(screen.queryByText(/Parents of school-a/)).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /message to send/i })).not.toBeInTheDocument();
  });
});
