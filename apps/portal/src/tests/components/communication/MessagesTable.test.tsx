import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

// R19-09: mock the hook with a real deleteMessage spy + a message row so the
// confirm-delete path is exercised (the prior mock forced isLoading:true and
// never returned deleteMessage, masking the TypeError bug).
const deleteMessageMock = vi.fn().mockResolvedValue(undefined);
const nextPageMock = vi.fn();
const previousPageMock = vi.fn();
let messagesError: Error | null = null;
const useMessagesArgs: unknown[] = [];
const messagesFixture = [
  {
    id: 'm1',
    subject: 'Hello world',
    is_read: true,
    created_at: '2026-01-01T00:00:00Z',
    sender: { id: 'u2', first_name: 'Ada', last_name: 'Lovelace' },
    recipients: [
      { id: 'u1', first_name: 'Grace', last_name: 'Hopper', read_at: null },
    ],
  },
];

vi.mock('@/hooks/useMessages', () => ({
  useMessages: (args: unknown) => (useMessagesArgs.push(args), {
    messages: messagesFixture,
    isLoading: false,
    sendMessage: vi.fn(),
    isSending: false,
    deleteMessage: deleteMessageMock,
    isDeleting: false,
    page: 1,
    total: 30,
    hasMore: true,
    nextPage: nextPageMock,
    previousPage: previousPageMock,
    error: messagesError,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ error }: any) => <div data-testid="errorstate">{error.message}</div> }));

import MessagesTable from '@/components/communication/MessagesTable';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQc()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MessagesTable', () => {
  beforeEach(() => {
    deleteMessageMock.mockClear();
    nextPageMock.mockClear();
    previousPageMock.mockClear();
    messagesError = null;
  });

  it('renders the mapped sender and caller read state', () => {
    const { getByText } = wrap(
      <MessagesTable searchQuery="" messageType="inbox" />
    );
    expect(getByText('Ada Lovelace')).toBeTruthy();
    expect(getByText('Read')).toBeTruthy();
  });

  it('exposes preserved server pagination', () => {
    const { getByLabelText } = wrap(
      <MessagesTable searchQuery="" messageType="inbox" />
    );
    fireEvent.click(getByLabelText('Next messages page'));
    expect(nextPageMock).toHaveBeenCalledTimes(1);
    expect(getByLabelText('Previous messages page')).toBeDisabled();
  });

  it('requests sent messages with the search text and shows recipients under a To column', () => {
    wrap(<MessagesTable searchQuery="Hello" messageType="sent" />);
    expect(useMessagesArgs[useMessagesArgs.length - 1]).toEqual({ type: 'sent', search: 'Hello' });
    expect(screen.getByRole('table', { name: 'Sent messages list' })).toBeInTheDocument();
    expect(screen.getByText('To')).toBeInTheDocument();
    expect(screen.getByText(/Grace Hopper/)).toBeInTheDocument();
    expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument();
  });

  it('surfaces a message outage instead of rendering the table as data', () => {
    messagesError = new Error('messages offline');
    wrap(<MessagesTable searchQuery="" messageType="inbox" />);
    expect(screen.getByTestId('errorstate')).toHaveTextContent('messages offline');
    expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument();
  });

  // R19-09 regression: confirming a delete must call the real deleteMessage
  // mutation and NOT throw "deleteMessage is not a function".
  it('confirm-delete calls deleteMessage with the row id and does not throw', async () => {
    const { getByLabelText, baseElement } = wrap(
      <MessagesTable searchQuery="" messageType="inbox" />
    );

    // Open the confirm dialog for the row's delete affordance.
    fireEvent.click(getByLabelText('Delete message: Hello world'));

    // The dialog renders into a portal (document.body), so query baseElement.
    // Target the confirm button by variant to avoid the title/button
    // "Delete Message" text collision.
    const confirmBtn = await waitFor(() => {
      const btn = baseElement.querySelector(
        'button[variant="destructive"]',
      ) as HTMLButtonElement | null;
      expect(btn).toBeTruthy();
      return btn!;
    });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(deleteMessageMock).toHaveBeenCalledWith('m1');
    });
  });
});
