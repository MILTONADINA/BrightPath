import { beforeEach, describe, it, expect, vi } from 'vitest';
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

const audit = vi.hoisted(() => ({
  args: [] as unknown[],
  state: {
    logs: [] as Array<{ id: string; user_id: string; action: string; entity_type: string; entity_id?: string; ip_address?: string; created_at: string }>,
    isLoading: false,
    error: null as Error | null,
  },
}));

vi.mock('@/hooks/useAuditLogs', () => ({
  useAuditLogs: (filters: unknown) => {
    audit.args.push(filters);
    return audit.state;
  },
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

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

import AuditLogViewer from '@/pages/admin/AuditLogViewer';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AuditLogViewer', () => {
  beforeEach(() => {
    audit.args.length = 0;
    audit.state = { logs: [], isLoading: false, error: null };
  });

  it('requests unfiltered logs and shows the no-logs message when there are none', () => {
    const { getByText, getByTestId } = wrap(<AuditLogViewer />);
    expect(audit.args[0]).toEqual({ action: undefined, entity_type: undefined });
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Audit Logs');
    expect(getByText('No audit logs')).toBeInTheDocument();
    expect(getByText('0 events (max 100)')).toBeInTheDocument();
  });

  it('lists each event with its action, entity, truncated ids and IP', () => {
    audit.state.logs = [
      { id: 'l1', user_id: 'abcdef1234567890', action: 'delete', entity_type: 'student', entity_id: '99887766554433', ip_address: '10.0.0.7', created_at: '2026-05-06T07:08:09' },
    ];
    const { getByText, getAllByText } = wrap(<AuditLogViewer />);
    expect(getByText('1 events (max 100)')).toBeInTheDocument();
    expect(getByText('May 6, 2026 07:08:09')).toBeInTheDocument();
    expect(getAllByText('delete').length).toBeGreaterThan(0);
    expect(getByText('(99887766...)')).toBeInTheDocument();
    expect(getByText('abcdef12...')).toBeInTheDocument();
    expect(getByText('10.0.0.7')).toBeInTheDocument();
  });

  it('shows the load failure instead of an empty log', () => {
    audit.state.error = new Error('forbidden');
    const { getByTestId, queryByText } = wrap(<AuditLogViewer />);
    expect(getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load audit logs');
    expect(queryByText('No audit logs')).toBeNull();
  });
});
