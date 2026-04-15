import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('date-fns', () => ({
  format: (date: any, fmt: string) => `2024-01-01 10:00`,
}));

vi.mock('@mui/icons-material/AccessTime', () => ({ default: () => <span>time</span> }));
vi.mock('@mui/icons-material/ChatBubble', () => ({ default: () => <span>chat-bubble</span> }));
vi.mock('@mui/icons-material/Chat', () => ({ default: () => <span>chat</span> }));
vi.mock('@mui/icons-material/CheckCircle', () => ({ default: () => <span>check</span> }));
vi.mock('@mui/icons-material/History', () => ({ default: () => <span>history</span> }));
vi.mock('@mui/icons-material/Mail', () => ({ default: () => <span>mail</span> }));
vi.mock('@mui/icons-material/Smartphone', () => ({ default: () => <span>phone</span> }));
vi.mock('@mui/icons-material/Visibility', () => ({ default: () => <span>eye</span> }));
vi.mock('@mui/icons-material/Warning', () => ({ default: () => <span>warn</span> }));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick }: any) => <button onClick={onClick}>{children}</button>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="spinner" />,
}));

import { SentMessagesHistory } from '@/components/teacher/messages/SentMessagesHistory';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockMessages = [
  {
    id: 'msg-1',
    subject: 'Hello Parents',
    body: 'Please attend the meeting tomorrow.',
    channel: 'email',
    status: 'sent',
    created_at: '2024-01-01T10:00:00Z',
  },
  {
    id: 'msg-2',
    subject: 'Fee Reminder',
    body: 'Please pay fees.',
    channel: 'sms',
    status: 'failed',
    created_at: '2024-01-02T10:00:00Z',
  },
];

describe('SentMessagesHistory', () => {
  it('renders without crashing', () => {
    wrap(<SentMessagesHistory messages={[]} isLoading={false} />);
    expect(screen.getByText('Sent Messages')).toBeTruthy();
  });

  it('shows Show History button initially', () => {
    wrap(<SentMessagesHistory messages={[]} isLoading={false} />);
    expect(screen.getByText('Show History')).toBeTruthy();
  });

  it('toggles to Hide History when clicked', () => {
    wrap(<SentMessagesHistory messages={[]} isLoading={false} />);
    fireEvent.click(screen.getByText('Show History'));
    expect(screen.getByText('Hide History')).toBeTruthy();
  });

  it('shows empty message when no messages and expanded', () => {
    wrap(<SentMessagesHistory messages={[]} isLoading={false} />);
    fireEvent.click(screen.getByText('Show History'));
    expect(screen.getByText('No sent messages yet')).toBeTruthy();
  });

  it('shows spinner when loading and expanded', () => {
    wrap(<SentMessagesHistory messages={[]} isLoading />);
    fireEvent.click(screen.getByText('Show History'));
    expect(screen.getByTestId('spinner')).toBeTruthy();
  });

  it('shows messages when expanded', () => {
    wrap(<SentMessagesHistory messages={mockMessages} isLoading={false} />);
    fireEvent.click(screen.getByText('Show History'));
    expect(screen.getByText('Hello Parents')).toBeTruthy();
    expect(screen.getByText('Fee Reminder')).toBeTruthy();
  });

  it('does not show messages before expanding', () => {
    wrap(<SentMessagesHistory messages={mockMessages} isLoading={false} />);
    expect(screen.queryByText('Hello Parents')).toBeNull();
  });

  it('shows message body content', () => {
    wrap(<SentMessagesHistory messages={mockMessages} isLoading={false} />);
    fireEvent.click(screen.getByText('Show History'));
    expect(screen.getByText('Please attend the meeting tomorrow.')).toBeTruthy();
  });
});
