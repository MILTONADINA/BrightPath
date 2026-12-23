import { afterEach, describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { mockBffSessions, otherSession } from '../../helpers/bff-sessions';
import { BffSessionsClient } from '@/lib/web-session/bff-sessions-client';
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
  afterEach(() => { vi.restoreAllMocks(); });
  beforeEach(() => {
    mockBffSessions();
    revokeSessionMutate.mockClear();
    revokeAllOtherSessionsMutate.mockClear();
    mockSessions = [];
  });

  it('in BFF mode lists the BFF sessions by device class, marks this device and hides legacy IP columns', async () => {
    wrap(<SessionManagementDashboard />);
    const list = await screen.findByRole('list', { name: 'Your sessions' });
    expect(BffSessionsClient.prototype.list).toHaveBeenCalledExactlyOnceWith({ cursor: null });
    expect(within(list).getByText('Computer')).toBeInTheDocument();
    expect(within(list).getByText('Phone')).toBeInTheDocument();
    expect(within(list).getByText('This device')).toBeInTheDocument();
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Session Management');
    expect(screen.queryByText('IP')).toBeNull();
    expect(screen.queryByText('Logout All Others')).toBeNull();
  });

  it('signs out everywhere including this device only after confirmation', async () => {
    wrap(<SessionManagementDashboard />);
    await screen.findByRole('list', { name: 'Your sessions' });
    fireEvent.click(screen.getByRole('button', { name: 'Sign out everywhere' }));
    expect(BffSessionsClient.prototype.revokeAll).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Yes, sign out everywhere' }));
    await waitFor(() => expect(BffSessionsClient.prototype.revokeAll).toHaveBeenCalledExactlyOnceWith());
    expect(revokeAllOtherSessionsMutate).not.toHaveBeenCalled();
  });

  it('revokes the selected opaque reference after confirmation without rendering raw session ids', async () => {
    mockSessions = [
      { id: 'sess-current', device_type: 'desktop', last_active_at: '2026-06-15T00:00:00Z', is_current: true },
      { id: 'sess-other', device_type: 'mobile', last_active_at: '2026-06-15T00:00:00Z', is_current: false },
    ];
    wrap(<SessionManagementDashboard />);
    await screen.findByRole('list', { name: 'Your sessions' });
    const row = screen.getByText('Phone').closest('li');
    expect(row).not.toBeNull();
    if (!row) throw new Error('Phone session row missing');
    fireEvent.click(within(row).getByRole('button', { name: 'Sign out this device' }));
    expect(BffSessionsClient.prototype.revoke).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Yes, sign out' }));
    await waitFor(() => expect(BffSessionsClient.prototype.revoke).toHaveBeenCalledExactlyOnceWith(otherSession));
    expect(revokeSessionMutate).not.toHaveBeenCalled();
    expect(screen.queryByText('sess-other')).toBeNull();
    expect(screen.queryByText(otherSession.revokeRef)).toBeNull();
  });
});
