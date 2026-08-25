import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const mutateSpy = vi.fn();
const readState = vi.hoisted(() => ({
  conversations: {
    data: [] as unknown[],
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
  unread: {
    data: 0,
    error: null as Error | null,
    refetch: vi.fn(),
  },
  recipients: {
    data: [{ id: 'recipient-1', first_name: 'Jane', last_name: 'Doe', email: 'jane@x.io' }],
    error: null as Error | null,
    refetch: vi.fn(),
  },
}));

vi.mock('@/hooks/useConversations', () => ({
  useConversations: () => readState.conversations,
  useUnreadMessageCount: () => readState.unread,
  useAvailableTeachers: () => readState.recipients,
  useCreateConversation: () => ({ mutate: mutateSpy, isPending: false }),
}));

// Non-parent caller (admin) — the role that previously dropped the recipient.
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: (role: string) => role === 'admin', isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button type="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea {...props} />
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogTrigger: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ onValueChange, children }: any) => (
    <div data-testid="select">
      <button type="button" data-testid="pick-recipient" onClick={() => onValueChange('recipient-1')}>pick</button>
      {children}
    </div>
  ),
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children }: any) => <div>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
}));

vi.mock('@/pages/messaging/ConversationList', () => ({
  ConversationList: (props: any) => <div data-testid="ConversationList">{props.children || 'ConversationList'}</div>
}));

vi.mock('@/pages/messaging/MessageThread', () => ({
  MessageThread: (props: any) => <div data-testid="MessageThread">{props.children || 'MessageThread'}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message, retry }: any) => (
    <div data-testid="read-error">
      <p>{title}</p>
      <p>{message}</p>
      <button type="button" onClick={retry}>Retry</button>
    </div>
  ),
}));

import ConversationsPage from '@/pages/messaging/ConversationsPage';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('ConversationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    readState.conversations.data = [];
    readState.conversations.isLoading = false;
    readState.conversations.error = null;
    readState.unread.data = 0;
    readState.unread.error = null;
    readState.recipients.data = [
      { id: 'recipient-1', first_name: 'Jane', last_name: 'Doe', email: 'jane@x.io' },
    ];
    readState.recipients.error = null;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<ConversationsPage />);
    expect(container).toBeTruthy();
  });

  it('reads the role collection instead of the role-less profile payload', () => {
    const { getByText } = wrap(<ConversationsPage />);
    expect(getByText('Communicate with parents')).toBeInTheDocument();
  });

  it('enables new conversations backed by the relationship recipient directory', () => {
    wrap(<ConversationsPage />);
    expect(screen.getByRole('button', { name: 'New Message' })).toBeEnabled();
  });

  it.each([
    ['conversation inventory', 'conversations'],
    ['unread count', 'unread'],
    ['recipient inventory', 'recipients'],
  ] as const)('renders a retryable error before empty messaging data when the %s read fails', (_label, key) => {
    readState[key].error = new Error(`${key} unavailable`);

    wrap(<ConversationsPage />);

    expect(screen.getByText('Messages unavailable')).toBeInTheDocument();
    expect(screen.queryByTestId('ConversationList')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(readState[key].refetch).toHaveBeenCalledTimes(1);
  });

  it('sends the selected recipient as teacher_id for a non-parent caller (not self)', () => {
    mutateSpy.mockClear();
    const { getByTestId, getByPlaceholderText, getByText } = wrap(<ConversationsPage />);

    fireEvent.click(getByTestId('pick-recipient'));
    fireEvent.change(getByPlaceholderText('What is this about?'), { target: { value: 'Homework' } });
    fireEvent.change(getByPlaceholderText('Type your message...'), { target: { value: 'Hello there' } });
    fireEvent.click(getByText('Send'));

    expect(mutateSpy).toHaveBeenCalledTimes(1);
    const payload = mutateSpy.mock.calls[0][0];
    // The chosen recipient must be the conversation participant — not the admin themself.
    expect(payload.teacher_id).toBe('recipient-1');
    expect(payload.teacher_id).not.toBe('u1');
    expect(payload).not.toHaveProperty('parent_id');
    expect(payload.subject_line).toBe('Homework');
    expect(payload.initial_message).toBe('Hello there');
    expect(payload.client_message_id).toEqual(expect.any(String));

    fireEvent.click(getByText('Send'));
    expect(mutateSpy.mock.calls[1][0].client_message_id).toBe(
      payload.client_message_id,
    );
  });
});
