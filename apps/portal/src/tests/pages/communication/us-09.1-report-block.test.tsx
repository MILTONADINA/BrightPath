/**
 * US-09.1 report and block in the message thread (features/feature-09 FR-001,
 * FR-016). Written per the owner order of 2026-11-10; not run until the whole
 * platform is coded.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ORG_ID, UUID_RE, apiError, getStub, renderWithProviders, setOnline } from './comm-test-utils';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
// No backend communication capability projection exists, so the real function asks
// nothing and grants nothing (comm-safety-capabilities.test.ts). Stand in for the
// future projection with the list each case hands to getStub.
vi.mock('@/lib/api/comm-safety', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/comm-safety')>()),
  fetchCommCapabilities: async () => {
    const { backendApi } = await import('@/lib/api/backendApi');
    const { data } = await backendApi.get<{ capabilities: string[] }>('/communication/capabilities');
    return new Set(data.capabilities);
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'me' }, getCurrentOrganizationId: () => ORG_ID }),
}));

const CONV = '77777777-7777-4777-8777-777777777777';
const MSG = '88888888-8888-4888-8888-888888888888';
const OTHER = '99999999-9999-4999-8999-999999999999';

const messages = vi.hoisted(() => ({ list: [] as unknown[] }));
const sendMutate = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useConversations', () => ({
  useConversationMessages: () => ({
    data: messages.list,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    hasNextPage: false,
    fetchNextPage: vi.fn(),
    isFetchingNextPage: false,
  }),
  useSendMessage: () => ({ mutate: sendMutate, isPending: false }),
  useMarkMessagesRead: () => ({ mutate: vi.fn() }),
}));

import { backendApi } from '@/lib/api/backendApi';
import { MessageThread } from '@/pages/messaging/MessageThread';

const received = { id: MSG, sender_id: OTHER, message: 'Hello', created_at: '2026-11-12T08:00:00Z' };

describe('US-09.1 report and block', () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.post).mockReset();
    sendMutate.mockReset();
    messages.list = [received];
    setOnline(true);
  });

  it('renders no safety actions without report or block capability (absent, not disabled)', async () => {
    vi.mocked(backendApi.get).mockImplementation(getStub([]) as never);
    renderWithProviders(<MessageThread conversationId={CONV} />);
    expect(await screen.findByText('Hello')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Message safety actions' })).not.toBeInTheDocument();
  });

  it('never offers safety actions on the caller’s own message', async () => {
    messages.list = [{ ...received, sender_id: 'me' }];
    vi.mocked(backendApi.get).mockImplementation(getStub(['communication.report', 'communication.block']) as never);
    renderWithProviders(<MessageThread conversationId={CONV} />);
    await screen.findByText('Hello');
    expect(screen.queryByRole('button', { name: 'Message safety actions' })).not.toBeInTheDocument();
  });

  it('reports with category, what-happens-next, safety notice and an idempotent request', async () => {
    vi.mocked(backendApi.get).mockImplementation(getStub(['communication.report']) as never);
    vi.mocked(backendApi.post).mockResolvedValue({ data: { id: 'rep1', status: 'open' } } as never);
    renderWithProviders(<MessageThread conversationId={CONV} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Message safety actions' }));
    expect(screen.queryByRole('menuitem', { name: 'Block sender' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Report message' }));

    expect(screen.getByText('What happens next')).toBeInTheDocument();
    expect(screen.getByText('Who sees it')).toBeInTheDocument();
    expect(screen.getByText(/If anyone is in danger right now/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send report' })).toBeDisabled();

    await userEvent.click(screen.getByLabelText(/Abuse or misuse/));
    await userEvent.click(screen.getByLabelText('A threat'));
    await userEvent.click(screen.getByRole('button', { name: 'Send report' }));

    const [path, body, config] = vi.mocked(backendApi.post).mock.calls[0];
    expect(path).toBe('/communication/message-reports');
    expect(body).toMatchObject({ conversation_id: CONV, message_id: MSG, purpose: 'abuse', reason_code: 'threat' });
    expect(body).not.toHaveProperty('note');
    expect((body as { intent_id: string }).intent_id).toMatch(UUID_RE);
    expect(config).toEqual({ headers: { 'Idempotency-Key': (body as { intent_id: string }).intent_id } });
    expect(
      await screen.findByText(
        'Thank you. We have your report. A trained reviewer will look at it. You may not hear back about the details.',
      ),
    ).toBeInTheDocument();
  });

  it('reuses the same intent id when the user retries a failed report', async () => {
    vi.mocked(backendApi.get).mockImplementation(getStub(['communication.report']) as never);
    vi.mocked(backendApi.post)
      .mockRejectedValueOnce(Object.assign(new Error('network'), {}))
      .mockResolvedValueOnce({ data: { id: 'rep1' } } as never);
    renderWithProviders(<MessageThread conversationId={CONV} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Message safety actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Report message' }));
    await userEvent.click(screen.getByLabelText(/Abuse or misuse/));
    await userEvent.click(screen.getByLabelText('Harassment or bullying'));
    await userEvent.click(screen.getByRole('button', { name: 'Send report' }));
    // INV-VERIFY-191: a lost answer is an unconfirmed save, never "Nothing was saved".
    expect(await screen.findByText(/We could not confirm whether this was saved/)).toBeInTheDocument();
    expect(screen.queryByText('You are offline. Nothing was saved.')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Send report' }));
    const ids = vi.mocked(backendApi.post).mock.calls.map(([, b]) => (b as { intent_id: string }).intent_id);
    expect(ids[0]).toBe(ids[1]);
  });

  it('blocks the sender after restating the effect and shows the blocked state instead of the composer', async () => {
    vi.mocked(backendApi.get).mockImplementation(getStub(['communication.block']) as never);
    vi.mocked(backendApi.post).mockResolvedValue({
      data: { id: 'b1', blocker_id: 'me', blockee_id: OTHER, state: 'active', version: 1 },
    } as never);
    renderWithProviders(<MessageThread conversationId={CONV} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Message safety actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Block sender' }));
    expect(screen.getByText(/You will no longer be able to message each other/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Block' }));
    const [path, body] = vi.mocked(backendApi.post).mock.calls[0];
    expect(path).toBe('/communication/user-blocks');
    expect(body).toMatchObject({ blockee_id: OTHER });
    expect(await screen.findByText('You can no longer message this person.')).toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Type a message...')).not.toBeInTheDocument();
  });

  it('shows a plain-language error when the block is refused by code', async () => {
    vi.mocked(backendApi.get).mockImplementation(getStub(['communication.block']) as never);
    vi.mocked(backendApi.post).mockRejectedValue(apiError('COMM_CAPABILITY_NOT_GRANTED'));
    renderWithProviders(<MessageThread conversationId={CONV} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Message safety actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Block sender' }));
    await userEvent.click(screen.getByRole('button', { name: 'Block' }));
    expect(await screen.findByText('You do not have permission to do this.')).toBeInTheDocument();
  });

  it('shows the retracted state without the body or safety actions', async () => {
    messages.list = [{ ...received, message: 'secret', state: 'retracted' }];
    vi.mocked(backendApi.get).mockImplementation(getStub(['communication.report']) as never);
    renderWithProviders(<MessageThread conversationId={CONV} />);
    expect(await screen.findByText('This message was removed by its sender.')).toBeInTheDocument();
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Message safety actions' })).not.toBeInTheDocument();
  });

  it('shows the offline state and does not send while offline', async () => {
    setOnline(false);
    vi.mocked(backendApi.get).mockImplementation(getStub([]) as never);
    renderWithProviders(<MessageThread conversationId={CONV} />);
    expect(await screen.findByText('Online required; nothing is saved here')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
  });
});
