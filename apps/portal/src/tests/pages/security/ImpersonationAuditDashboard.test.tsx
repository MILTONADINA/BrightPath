import { beforeEach, describe, it, expect, vi } from 'vitest';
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

const auditState = vi.hoisted(() => ({
  logs: [{ id: 'i1', impersonator_name: 'Admin', target_user_name: 'User', reason: 'Support', started_at: '2026-01-01T00:00:00.000Z', ended_at: undefined }] as Array<{ id: string; impersonator_name: string; target_user_name: string; reason: string; started_at: string; ended_at?: string }>,
  stats: undefined as Record<string, number> | undefined,
  limit: undefined as number | undefined,
  canAudit: true,
  endMutate: vi.fn(),
}));
vi.mock('@/hooks/useImpersonationAudit', () => ({
  useImpersonationAudit: (filters: { limit: number }) => {
    auditState.limit = filters.limit;
    return { data: auditState.logs, isLoading: false, error: null, canAudit: auditState.canAudit, refetch: vi.fn() };
  },
  useImpersonationStats: () => ({ data: auditState.stats, isLoading: false, error: null }),
  useEndImpersonation: () => ({ data: [], isLoading: false, error: null, mutate: auditState.endMutate, mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message }: any) => <div data-testid="errorstate"><h2>{title}</h2><p>{message}</p></div>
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import ImpersonationAuditDashboard from '@/pages/security/ImpersonationAuditDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  auditState.canAudit = true;
  auditState.logs = [{ id: 'i1', impersonator_name: 'Admin', target_user_name: 'User', reason: 'Support', started_at: '2026-01-01T00:00:00.000Z', ended_at: undefined }];
});

describe('ImpersonationAuditDashboard', () => {
  it('lists an active session with its actors, reason and Active badge, and ends it by id on End', () => {
    auditState.endMutate.mockReset();
    wrap(<ImpersonationAuditDashboard />);
    expect(screen.getByText('Impersonation Logs')).toBeInTheDocument();
    const row = screen.getByText('Admin').closest<HTMLElement>('[data-testid="tablerow"]');
    expect(row).not.toBeNull();
    expect(within(row!).getByText('User')).toBeInTheDocument();
    expect(within(row!).getByText('Support')).toBeInTheDocument();
    expect(within(row!).getByText('Active')).toBeInTheDocument();
    expect(auditState.endMutate).not.toHaveBeenCalled();
    fireEvent.click(within(row!).getByText('End'));
    expect(auditState.endMutate).toHaveBeenCalledExactlyOnceWith('i1');
  });

  it('shows Ended and no End action for a finished session', () => {
    auditState.logs = [{ id: 'i2', impersonator_name: 'Admin', target_user_name: 'User', reason: 'Support', started_at: '2026-01-01T00:00:00.000Z', ended_at: '2026-01-01T00:10:00.000Z' }];
    wrap(<ImpersonationAuditDashboard />);
    expect(screen.getByText('Ended')).toBeInTheDocument();
    expect(screen.queryByText('End')).toBeNull();
  });

  it('shows the empty state when no sessions are returned', () => {
    auditState.logs = [];
    wrap(<ImpersonationAuditDashboard />);
    expect(screen.getByText('No impersonation logs')).toBeInTheDocument();
    expect(screen.getByText('Complete history: 0 sessions, newest first')).toBeInTheDocument();
  });

  it('never substitutes the capped log page for unavailable 30-day stats', () => {
    wrap(<ImpersonationAuditDashboard />);
    const activeCard = screen.getByText('Active (last 30 days)').closest<HTMLElement>('[data-testid="card"]');
    expect(activeCard).not.toBeNull();
    expect(within(activeCard!).getByText('—')).toBeInTheDocument();
    expect(within(activeCard!).queryByText('1')).toBeNull();
    expect(screen.getByText('Complete history: 1 session, newest first')).toBeInTheDocument();
    expect(auditState.limit).toBe(50);
  });

  it('renders every session returned by exhaustive cursor traversal', () => {
    auditState.logs = Array.from({ length: 21 }, (_, index) => ({
      id: `i${index + 1}`,
      impersonator_name: `Admin ${index + 1}`,
      target_user_name: 'User',
      reason: 'Support',
      started_at: '2026-01-01T00:00:00.000Z',
      ended_at: '2026-01-01T00:10:00.000Z',
    }));

    wrap(<ImpersonationAuditDashboard />);

    expect(screen.getByText('Admin 21')).toBeInTheDocument();
    expect(screen.getByText('Complete history: 21 sessions, newest first')).toBeInTheDocument();
  });

  it('renders a distinct authorization state instead of an empty audit trail when the query is role-disabled', () => {
    auditState.canAudit = false;
    wrap(<ImpersonationAuditDashboard />);
    expect(screen.getByText('Administrator access required')).toBeInTheDocument();
    expect(screen.queryByText('No impersonation logs')).toBeNull();
    expect(screen.queryByText(/sessions loaded/)).toBeNull();
  });
});
