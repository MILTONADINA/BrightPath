import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

const comm = vi.hoisted(() => {
  const state = {
    messages: [] as CommunicationMessage[],
    fetchStudentCommunicationMessages: vi.fn((_studentId: string) => Promise.resolve(state.messages)),
    sendParentToSchoolMessage: vi.fn(),
  };
  return state;
});
vi.mock('@/lib/api/communication', () => ({
  fetchStudentCommunicationMessages: comm.fetchStudentCommunicationMessages,
  sendParentToSchoolMessage: comm.sendParentToSchoolMessage,
}));

import type { CommunicationMessage } from '@/lib/api/communication';
import { CommunicationCenter } from '@/components/parents/CommunicationCenter';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CommunicationCenter', () => {
  it('fetches the student thread and shows each loaded message with count and read rate', async () => {
    comm.messages = [
      { id: 'm1', type: 'email', content: 'Fees reminder for term 2', timestamp: '2026-03-02T09:00:00Z', status: 'read', sender: 'Bursar' },
      { id: 'm2', type: 'sms', content: 'Sports day on Friday', timestamp: '2026-03-03T09:00:00Z', status: 'sent', sender: 'Head Teacher' },
    ];
    wrap(<CommunicationCenter studentId="id1" />);

    expect(await screen.findByText('Fees reminder for term 2')).toBeInTheDocument();
    expect(comm.fetchStudentCommunicationMessages).toHaveBeenCalledWith('id1');
    expect(screen.getByText('Sports day on Friday')).toBeInTheDocument();
    expect(screen.getByText('Head Teacher')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.queryByText('No messages found')).not.toBeInTheDocument();
  });

  it('does not render a non-functional "Call School" button', () => {
    const { queryByText } = wrap(<CommunicationCenter studentId="id1" />);
    expect(queryByText('Call School')).toBeNull();
  });

  it('labels message count and read rate as the capped loaded thread', () => {
    wrap(<CommunicationCenter studentId="s1" />);
    expect(screen.getByText('Messages loaded (200 maximum)')).toBeInTheDocument();
    expect(screen.getByText('Read rate (loaded messages)')).toBeInTheDocument();
    expect(screen.queryByText('Total Messages')).toBeNull();
  });
});
