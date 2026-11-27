import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('date-fns', async () => {
  const actual = await vi.importActual('date-fns');
  return { ...actual, formatDistanceToNow: () => '2 hours ago' };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div {...p}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...p }: any) => <span data-testid="badge" {...p}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ onChange, value, placeholder, ...p }: any) => <input onChange={onChange} value={value ?? ''} placeholder={placeholder} {...p} />,
}));

vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children, ...p }: any) => <div data-testid="avatar" {...p}>{children}</div>,
  AvatarFallback: ({ children, ...p }: any) => <div {...p}>{children}</div>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...p }: any) => <div {...p}>{children}</div>,
}));

import { ConversationList } from '@/pages/messaging/ConversationList';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockConversations = [
  {
    id: 'conv1',
    subject_line: 'Math Homework',
    last_message_at: '2026-04-10T10:00:00Z',
    unread_count: 2,
    last_message: { message: 'Please check the assignment' },
    counterpart: { id: 'parent-1', display_name: 'Jane Smith' },
    teacher: { first_name: 'John', last_name: 'Doe' },
    parent: { first_name: 'Jane', last_name: 'Smith' },
  },
  {
    id: 'conv2',
    subject_line: 'Attendance',
    last_message_at: '2026-04-09T08:00:00Z',
    unread_count: 0,
    last_message: { message: 'Student was absent' },
    counterpart: { id: 'parent-2', display_name: 'Bob Brown' },
    teacher: { first_name: 'Alice', last_name: 'Walker' },
    parent: { first_name: 'Bob', last_name: 'Brown' },
  },
];

describe('ConversationList', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <ConversationList
        conversations={[]}
        isLoading={false}
        isParent={false}
        searchTerm=""
        onSearchChange={vi.fn()}
        selectedConversation={null}
        onSelectConversation={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows loading text when isLoading=true', () => {
    wrap(
      <ConversationList
        conversations={[]}
        isLoading={true}
        isParent={false}
        searchTerm=""
        onSearchChange={vi.fn()}
        selectedConversation={null}
        onSelectConversation={vi.fn()}
      />
    );
    expect(screen.getByText('Loading...')).toBeTruthy();
  });

  it('shows empty state when no conversations', () => {
    wrap(
      <ConversationList
        conversations={[]}
        isLoading={false}
        isParent={false}
        searchTerm=""
        onSearchChange={vi.fn()}
        selectedConversation={null}
        onSelectConversation={vi.fn()}
      />
    );
    expect(screen.getByText('No conversations yet')).toBeTruthy();
  });

  it('renders the authorized conversation counterpart identity', () => {
    wrap(
      <ConversationList
        conversations={mockConversations}
        isLoading={false}
        isParent={false}
        searchTerm=""
        onSearchChange={vi.fn()}
        selectedConversation={null}
        onSelectConversation={vi.fn()}
      />
    );
    // First/last name are in separate spans; check via aria-label on the button
    expect(screen.getByLabelText('Conversation with Jane Smith')).toBeTruthy();
  });

  it('renders unread badge when unread_count > 0', () => {
    wrap(
      <ConversationList
        conversations={mockConversations}
        isLoading={false}
        isParent={false}
        searchTerm=""
        onSearchChange={vi.fn()}
        selectedConversation={null}
        onSelectConversation={vi.fn()}
      />
    );
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('renders search input', () => {
    wrap(
      <ConversationList
        conversations={[]}
        isLoading={false}
        isParent={false}
        searchTerm=""
        onSearchChange={vi.fn()}
        selectedConversation={null}
        onSelectConversation={vi.fn()}
      />
    );
    expect(screen.getByPlaceholderText('Search conversations...')).toBeTruthy();
  });

  it('calls onSelectConversation when conversation is clicked', () => {
    const onSelect = vi.fn();
    wrap(
      <ConversationList
        conversations={mockConversations}
        isLoading={false}
        isParent={false}
        searchTerm=""
        onSearchChange={vi.fn()}
        selectedConversation={null}
        onSelectConversation={onSelect}
      />
    );
    fireEvent.click(screen.getByLabelText('Conversation with Jane Smith'));
    expect(onSelect).toHaveBeenCalledWith('conv1');
  });

  it('calls onSearchChange when typing in search box', () => {
    const onSearchChange = vi.fn();
    wrap(
      <ConversationList
        conversations={[]}
        isLoading={false}
        isParent={false}
        searchTerm=""
        onSearchChange={onSearchChange}
        selectedConversation={null}
        onSelectConversation={vi.fn()}
      />
    );
    fireEvent.change(screen.getByPlaceholderText('Search conversations...'), { target: { value: 'math' } });
    expect(onSearchChange).toHaveBeenCalledWith('math');
  });
});
