import { beforeEach, describe, it, expect, vi } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'teacher' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('date-fns', async () => {
  const actual = await vi.importActual('date-fns');
  return { ...actual, format: () => 'Apr 11, 9:00 AM' };
});

const mockMutate = vi.fn();
const messageRead = vi.hoisted(() => ({
  data: [
    { id: 'm1', sender_id: 'u1', message: 'Hello there', created_at: '2026-04-11T09:00:00Z' },
    { id: 'm2', sender_id: 'u2', message: 'How are you?', created_at: '2026-04-11T09:05:00Z' },
  ],
  isLoading: false,
  error: null as Error | null,
  refetch: vi.fn(),
}));
vi.mock('@/hooks/useConversations', () => ({
  useConversationMessages: () => messageRead,
  useSendMessage: () => ({ mutate: mockMutate, isPending: false }),
  useMarkMessagesRead: () => ({ mutate: vi.fn() }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div {...p}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...p }: any) => <button onClick={onClick} disabled={disabled} {...p}>{children}</button>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ onChange, value, placeholder, ...p }: any) => <textarea onChange={onChange} value={value ?? ''} placeholder={placeholder} {...p} />,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: React.forwardRef(({ children, ...p }: any, ref: any) => <div ref={ref} {...p}>{children}</div>),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => (
    <div data-testid="message-error">
      <p>{title}</p>
      <button type="button" onClick={retry}>Retry</button>
    </div>
  ),
}));

import { MessageThread } from '@/pages/messaging/MessageThread';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MessageThread', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    messageRead.data = [
      { id: 'm1', sender_id: 'u1', message: 'Hello there', created_at: '2026-04-11T09:00:00Z' },
      { id: 'm2', sender_id: 'u2', message: 'How are you?', created_at: '2026-04-11T09:05:00Z' },
    ];
    messageRead.isLoading = false;
    messageRead.error = null;
  });

  it('sends the typed text to this conversation and clears the box on success', () => {
    wrap(<MessageThread conversationId="conv1" />);
    const textarea = screen.getByPlaceholderText('Type a message...');
    fireEvent.change(textarea, { target: { value: 'See you at 3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect(mockMutate).toHaveBeenCalledExactlyOnceWith(
      { conversationId: 'conv1', message: 'See you at 3' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
    const [, options] = mockMutate.mock.calls[0] as [unknown, { onSuccess: () => void }];
    act(() => options.onSuccess());
    expect(textarea).toHaveValue('');
  });

  it('renders Conversation header', () => {
    wrap(<MessageThread conversationId="conv1" />);
    expect(screen.getByText('Conversation')).toBeTruthy();
  });

  it('renders messages', () => {
    wrap(<MessageThread conversationId="conv1" />);
    expect(screen.getByText('Hello there')).toBeTruthy();
    expect(screen.getByText('How are you?')).toBeTruthy();
  });

  it('renders a retryable error before the empty-thread state when the read fails', () => {
    messageRead.data = [];
    messageRead.error = new Error('thread unavailable');

    wrap(<MessageThread conversationId="conv1" />);

    expect(screen.getByText('Conversation unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No messages yet. Send the first message!')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(messageRead.refetch).toHaveBeenCalledTimes(1);
  });

  it('renders message textarea', () => {
    wrap(<MessageThread conversationId="conv1" />);
    expect(screen.getByPlaceholderText('Type a message...')).toBeTruthy();
  });

  it('send button is disabled when message is empty', () => {
    wrap(<MessageThread conversationId="conv1" />);
    const buttons = screen.getAllByRole('button');
    const sendBtn = buttons[buttons.length - 1];
    expect(sendBtn.hasAttribute('disabled')).toBe(true);
  });

  it('send button becomes enabled when text is typed', () => {
    wrap(<MessageThread conversationId="conv1" />);
    const textarea = screen.getByPlaceholderText('Type a message...');
    fireEvent.change(textarea, { target: { value: 'New message' } });
    const buttons = screen.getAllByRole('button');
    const sendBtn = buttons[buttons.length - 1];
    expect(sendBtn.hasAttribute('disabled')).toBe(false);
  });
});
