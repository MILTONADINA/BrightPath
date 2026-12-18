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

let mockCommunications: any[] = [];
vi.mock('@/hooks/useCommunication', () => ({
  useCommunications: () => ({ data: mockCommunications, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import CommunicationsHub from '@/pages/communication/CommunicationsHub';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CommunicationsHub', () => {
  it('shows the empty state and zero-row window summary when no communications are loaded', () => {
    mockCommunications = [];
    wrap(<CommunicationsHub />);
    expect(screen.getByText('No communications')).toBeInTheDocument();
    expect(screen.queryByTestId('table')).not.toBeInTheDocument();
    expect(screen.getByText('Showing 0 rows from 0 loaded communications (50 maximum)')).toBeInTheDocument();
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Communications Hub');
  });

  it('sums recipient counts from backend _count.recipients (not recipient_count)', () => {
    mockCommunications = [
      { id: 'c1', type: 'announcement', subject: 'Hello', body: 'Body one', status: 'sent', created_at: '2026-01-01T00:00:00.000Z', _count: { recipients: 3, sent: 3, failed: 0 } },
      { id: 'c2', type: 'sms', subject: 'World', body: 'Body two', status: 'draft', created_at: '2026-01-02T00:00:00.000Z', _count: { recipients: 5, sent: 0, failed: 0 } },
    ];
    const { getAllByText } = wrap(<CommunicationsHub />);
    // Total recipients tile = 3 + 5 = 8 (would be 0 if reading the wrong field)
    expect(getAllByText('8').length).toBeGreaterThan(0);
    // Per-row recipient cells render the individual counts
    expect(getAllByText('3').length).toBeGreaterThan(0);
    expect(getAllByText('5').length).toBeGreaterThan(0);
    expect(screen.getByText('Recipients (50 most recent communications)')).toBeInTheDocument();
    expect(screen.getByText('Messages loaded (50 maximum)')).toBeInTheDocument();
    expect(screen.getByText('Showing 2 rows from 2 loaded communications (50 maximum)')).toBeInTheDocument();
  });
});
