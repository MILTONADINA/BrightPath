import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const mockGet = vi.fn().mockResolvedValue({
  data: {
    data: [],
    meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
  },
});
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) }
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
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

import AuditLogs from '@/pages/security/AuditLogs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AuditLogs', () => {
  it('shows the Audit Logs heading, Loading... first, then the empty state for an empty page', async () => {
    const freshQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { getByRole, getByText, findByText } = render(
      <QueryClientProvider client={freshQc}><MemoryRouter><AuditLogs /></MemoryRouter></QueryClientProvider>
    );
    expect(getByRole('heading', { level: 1, name: 'Audit Logs' })).toBeInTheDocument();
    expect(getByText('Loading...')).toBeInTheDocument();
    expect(await findByText('No audit logs found')).toBeInTheDocument();
  });

  it('queries the real /security/audit-logs route (not the POST-only /audit-logs)', () => {
    mockGet.mockClear();
    wrap(<AuditLogs />);
    expect(mockGet).toHaveBeenCalledWith('/security/audit-logs', { params: { limit: 100 } });
  });

  it('renders the security_audit_events shape (event_type/severity/description), not action/entity_type', async () => {
    mockGet.mockClear();
    mockGet.mockResolvedValueOnce({
      data: {
        data: [
          {
            id: 'e1',
            event_type: 'login_failed',
            severity: 'high',
            description: 'Invalid password',
            user_id: 'u9',
            ip_address: '10.0.0.1',
            created_at: '2026-07-10T00:00:00.000Z',
          },
        ],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      },
    });
    const freshQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByText } = render(
      <QueryClientProvider client={freshQc}><MemoryRouter><AuditLogs /></MemoryRouter></QueryClientProvider>
    );
    // Action column shows event_type, plus severity + description columns.
    expect(await findByText('login_failed')).toBeTruthy();
    expect(await findByText('high')).toBeTruthy();
    expect(await findByText('Invalid password')).toBeTruthy();
  });
});
