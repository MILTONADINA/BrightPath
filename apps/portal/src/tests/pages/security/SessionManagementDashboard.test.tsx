import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Mirror the REAL useSessionManagement return shape: query-derived
// sessions/isLoading/error plus two react-query mutation objects.
const revokeSessionMutate = vi.fn();
const revokeAllOtherSessionsMutate = vi.fn();
let mockSessions: Array<Record<string, unknown>> = [];

vi.mock('@/hooks/useSessionManagement', () => ({
  useSessionManagement: () => ({
    sessions: mockSessions,
    isLoading: false,
    error: null,
    revokeSession: { mutate: revokeSessionMutate, isPending: false },
    revokeAllOtherSessions: { mutate: revokeAllOtherSessionsMutate, isPending: false },
  }),
  useSessionSettings: () => ({ data: { idle_timeout_minutes: 30 } }),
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import SessionManagementDashboard from '@/pages/security/SessionManagementDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SessionManagementDashboard', () => {
  beforeEach(() => {
    revokeSessionMutate.mockClear();
    revokeAllOtherSessionsMutate.mockClear();
    mockSessions = [];
  });

  it('renders without crashing', () => {
    const { container } = wrap(<SessionManagementDashboard />);
    expect(container).toBeTruthy();
  });

  it('"Logout All Others" calls revokeAllOtherSessions.mutate with { keepCurrent: true }', () => {
    wrap(<SessionManagementDashboard />);
    fireEvent.click(screen.getByText(/Logout All Others/i));
    expect(revokeAllOtherSessionsMutate).toHaveBeenCalledWith({ keepCurrent: true });
  });

  it('per-row "Revoke" calls revokeSession.mutate with the session id (non-current only)', () => {
    mockSessions = [
      { id: 'sess-current', device_type: 'desktop', last_active_at: '2026-06-15T00:00:00Z', is_current: true },
      { id: 'sess-other', device_type: 'mobile', last_active_at: '2026-06-15T00:00:00Z', is_current: false },
    ];
    wrap(<SessionManagementDashboard />);
    fireEvent.click(screen.getByText('Revoke'));
    expect(revokeSessionMutate).toHaveBeenCalledWith('sess-other');
    // The current session must not expose a Revoke control.
    expect(screen.getAllByText('Revoke')).toHaveLength(1);
  });
});
