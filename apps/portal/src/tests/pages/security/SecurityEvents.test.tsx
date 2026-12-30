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

const mockState = vi.hoisted(() => ({
  events: [] as Array<Record<string, unknown>>,
  hookArgs: [] as unknown[],
}));

vi.mock('@/hooks/useSecurityEvents', () => ({
  useSecurityEvents: (args: unknown) => {
    mockState.hookArgs.push(args);
    return { events: mockState.events, isLoading: false, error: null, resolveEvent: vi.fn(), createEvent: vi.fn() };
  },
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

import SecurityEvents from '@/pages/security/SecurityEvents';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const makeEvent = (severity: string, resolved: boolean, id: string) => ({
  id,
  severity,
  resolved,
  event_type: 'login_attempt',
  description: 'desc',
  ip_address: null,
  created_at: new Date('2026-01-01T00:00:00Z').toISOString(),
});

describe('SecurityEvents', () => {
  it('queries all events (no resolved filter) and shows the empty state with zero counts', () => {
    mockState.events = [];
    mockState.hookArgs = [];
    const { getByText, getAllByText } = wrap(<SecurityEvents />);
    expect(mockState.hookArgs[0]).toEqual({ resolved: undefined });
    expect(getByText('No security events found')).toBeTruthy();
    // Total, Critical, Warnings, Resolved all render 0.
    expect(getAllByText('0')).toHaveLength(4);
  });

  it('counts open medium+high events as warnings and critical separately (backend low/medium/high/critical vocabulary)', () => {
    mockState.events = [
      makeEvent('low', false, 'e1'),
      makeEvent('medium', false, 'e2'),
      makeEvent('medium', false, 'e3'),
      makeEvent('high', false, 'e4'),
      makeEvent('critical', false, 'e5'),
      makeEvent('medium', true, 'e6'),
    ];
    const { getByText, getAllByText } = wrap(<SecurityEvents />);
    // total = 6
    expect(getByText('6')).toBeTruthy();
    // warnings = open medium (2) + open high (1) = 3 (was always 0 with stale 'warning' vocab)
    expect(getByText('3')).toBeTruthy();
    // critical (1) and resolved (1) both render as "1"
    expect(getAllByText('1').length).toBeGreaterThanOrEqual(2);
  });
});
