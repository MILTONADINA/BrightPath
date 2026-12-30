import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type AuditEventRow = {
  id: string; tenant_id: string; event_type: string; severity: string;
  description: string; ip_address: string; created_at: string;
};

const { mockUseSecurityAuditLogs } = vi.hoisted(() => ({
  mockUseSecurityAuditLogs: vi.fn(() => ({
    data: [] as AuditEventRow[], isLoading: false, error: null as Error | null, refetch: vi.fn(),
  })),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/usePlatform', () => ({
  useSecurityAuditLogs: mockUseSecurityAuditLogs,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

import SecurityAuditLog from '@/pages/platform/SecurityAuditLog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SecurityAuditLog', () => {
  beforeEach(() => {
    mockUseSecurityAuditLogs.mockReturnValue({
      data: [], isLoading: false, error: null, refetch: vi.fn(),
    });
  });

  it('when the audit read fails shows the load-failure state instead of zero counters', () => {
    mockUseSecurityAuditLogs.mockReturnValue({
      data: [], isLoading: false, error: new Error('audit read failed'), refetch: vi.fn(),
    });
    const view = wrap(<SecurityAuditLog />);
    expect(view.getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(view.getByTestId('errorstate')).toHaveAttribute('message', 'Please try again or contact support.');
    expect(view.queryByText('Critical Events')).toBeNull();
  });

  it('while loading shows a progress indicator and no counters', () => {
    mockUseSecurityAuditLogs.mockReturnValue({
      data: [], isLoading: true, error: null, refetch: vi.fn(),
    });
    const view = wrap(<SecurityAuditLog />);
    expect(view.getByRole('progressbar')).toBeInTheDocument();
    expect(view.queryByText('Critical Events')).toBeNull();
  });

  it('requests the complete audit log rather than a 100-row view', () => {
    wrap(<SecurityAuditLog />);
    expect(mockUseSecurityAuditLogs).toHaveBeenCalledWith();
  });

  it('derives security counters from canonical event fields instead of structurally fixed zeros', () => {
    mockUseSecurityAuditLogs.mockReturnValue({
      data: [
        {
          id: 'critical-login', tenant_id: 't1', event_type: 'login_failed',
          severity: 'critical', description: 'Credential stuffing detected',
          ip_address: '203.0.113.4', created_at: '2026-08-24T12:00:00Z',
        },
        {
          id: 'blocked-ip', tenant_id: 't1', event_type: 'blocked_ip',
          severity: 'warning', description: 'Source blocked',
          ip_address: '203.0.113.4', created_at: '2026-08-24T12:01:00Z',
        },
      ],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });

    const view = wrap(<SecurityAuditLog />);
    for (const label of ['Critical Events', 'Warnings', 'Failed Logins', 'Blocked IPs']) {
      const card = view.getByText(label).closest<HTMLElement>('[data-testid="card"]');
      expect(card).not.toBeNull();
      expect(within(card!).getByText('1')).toBeInTheDocument();
    }
    expect(view.getByText(/1 critical security event\(s\)/)).toBeInTheDocument();
    expect(view.getByText('Credential stuffing detected')).toBeInTheDocument();
  });
});
