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

const mockState = vi.hoisted(() => ({
  events: [] as Array<Record<string, unknown>>,
  sessions: [] as Array<Record<string, unknown>>,
  resolveEvent: vi.fn(),
  revokeSession: vi.fn(),
}));
vi.mock('@/hooks/useSecurityEvents', () => ({
  useSecurityEvents: () => ({ events: mockState.events, isLoading: false, error: null, resolveEvent: mockState.resolveEvent, createEvent: vi.fn() })
}));

vi.mock('@/hooks/useUserSessions', () => ({
  useUserSessions: () => ({ sessions: mockState.sessions, isLoading: false, error: null, revokeSession: mockState.revokeSession, revokeAllSessions: vi.fn() })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

import SecurityDashboard from '@/pages/security/SecurityDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SecurityDashboard', () => {
  it('counts events, sessions and unresolved critical alerts and wires Resolve/Revoke to the row id', () => {
    mockState.resolveEvent.mockClear();
    mockState.revokeSession.mockClear();
    mockState.events = [
      { id: 'ev-1', event_type: 'brute_force', severity: 'critical', description: 'Many failed logins', resolved: false },
      { id: 'ev-2', event_type: 'login', severity: 'critical', description: 'Old incident', resolved: true },
    ];
    mockState.sessions = [
      { id: 'sess-9', ip_address: '10.0.0.7', user_agent: 'Mozilla/5.0', last_active_at: '2026-12-01T10:00:00Z' },
    ];
    wrap(<SecurityDashboard />);
    expect(screen.getByRole('heading', { level: 1, name: /security dashboard/i })).toBeInTheDocument();
    const counts = screen.getAllByTestId('cardcontent').slice(0, 3).map((el) => el.textContent);
    expect(counts).toEqual(['2Total events logged', '1Currently active', '1Require attention']);
    expect(screen.getByText('Many failed logins')).toBeInTheDocument();
    expect(screen.getByText('10.0.0.7')).toBeInTheDocument();
    // Only the unresolved event offers Resolve.
    const resolve = screen.getAllByText('Resolve');
    expect(resolve).toHaveLength(1);
    resolve[0].click();
    expect(mockState.resolveEvent).toHaveBeenCalledWith('ev-1');
    screen.getByText('Revoke').click();
    expect(mockState.revokeSession).toHaveBeenCalledWith('sess-9');
  });

  it('maps each backend severity to a distinct badge variant', () => {
    mockState.events = [
      { id: '1', event_type: 'login', severity: 'critical', description: 'c', resolved: false },
      { id: '2', event_type: 'login', severity: 'high', description: 'h', resolved: false },
      { id: '3', event_type: 'login', severity: 'medium', description: 'm', resolved: false },
      { id: '4', event_type: 'login', severity: 'low', description: 'l', resolved: false },
    ];
    wrap(<SecurityDashboard />);
    const badgeVariant = (severity: string) =>
      screen
        .getAllByTestId('badge')
        .find((el) => el.textContent === severity)
        ?.getAttribute('variant');
    // medium/high must NOT collapse to the "secondary" fallback
    expect(badgeVariant('critical')).toBe('destructive');
    expect(badgeVariant('high')).toBe('warning');
    expect(badgeVariant('medium')).toBe('default');
    expect(badgeVariant('low')).toBe('secondary');
  });
});
