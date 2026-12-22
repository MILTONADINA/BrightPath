import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { MessageThreadsList, ViewThreadDialog, type MessageThread } from '@/pages/parent/MessageThreadsList';

const sent: MessageThread = {
  id: 'm1', subject: 'Fees query', body: 'When is the deadline?', created_at: '2026-03-01T09:00:00Z',
  sender_id: 'id1', recipient_id: 't1', sender_name: 'Parent', recipient_name: 'Mr Teacher', status: 'sent',
};
const received: MessageThread = {
  id: 'm2', subject: 'Sports day', body: 'Bring kit on Friday.', created_at: '2026-03-02T09:00:00Z',
  sender_id: 'h1', recipient_id: 'id1', sender_name: 'Ms Head', recipient_name: 'Parent', status: 'read',
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MessageThreadsList', () => {
  it('shows the no-messages state when there are no threads', () => {
    wrap(<MessageThreadsList threads={[]} profileId="id1" onSelectThread={vi.fn()} />);
    expect(screen.getByText('No messages yet')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('labels sent threads To: and received threads From:, and selects a thread by click or Enter', () => {
    const onSelectThread = vi.fn();
    wrap(<MessageThreadsList threads={[sent, received]} profileId="id1" onSelectThread={onSelectThread} />);
    const [sentCard, receivedCard] = screen.getAllByRole('button');
    expect(within(sentCard).getByText('Fees query')).toBeInTheDocument();
    expect(within(sentCard).getByText(/To: Mr Teacher/)).toBeInTheDocument();
    expect(within(receivedCard).getByText(/From: Ms Head/)).toBeInTheDocument();
    fireEvent.click(sentCard);
    fireEvent.keyDown(receivedCard, { key: 'Enter' });
    expect(onSelectThread.mock.calls).toEqual([[sent], [received]]);
  });

  it('shows the open thread subject, sender and body in ViewThreadDialog and closes on Close', () => {
    const onOpenChange = vi.fn();
    wrap(<ViewThreadDialog open onOpenChange={onOpenChange} thread={received} profileId="id1" />);
    expect(screen.getByText('Sports day')).toBeInTheDocument();
    expect(screen.getByText(/From: Ms Head/)).toBeInTheDocument();
    expect(screen.getByText('Bring kit on Friday.')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Close'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders no thread content while ViewThreadDialog is closed', () => {
    wrap(<ViewThreadDialog open={false} onOpenChange={vi.fn()} thread={received} profileId="id1" />);
    expect(screen.queryByText('Bring kit on Friday.')).toBeNull();
  });
});
