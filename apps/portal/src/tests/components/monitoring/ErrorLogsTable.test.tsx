import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mutable mock return so each test drives a distinct hook state. The
// undefined-data case is the one the R16-09 precedence bug suppresses.
const errorsState = vi.hoisted(() => ({
  current: { errors: undefined as unknown, isLoading: true, error: null as Error | null, refetch: vi.fn(), logError: vi.fn(), resolveError: vi.fn() },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useErrorLogs', () => ({
  useErrorLogs: () => errorsState.current,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error, retry }: { error: Error; retry: () => void }) => (
    <button onClick={retry}>{error.message}</button>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import { ErrorLogsTable } from '@/components/monitoring/ErrorLogsTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ErrorLogsTable', () => {
  beforeEach(() => {
    errorsState.current = { errors: undefined, isLoading: true, error: null, refetch: vi.fn(), logError: vi.fn(), resolveError: vi.fn() };
  });

  it('shows a "Loading error logs..." status, and no empty state, while logs load', () => {
    wrap(<ErrorLogsTable />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading error logs...');
    expect(screen.queryByText('No errors logged')).toBeNull();
  });

  // R16-09 regression: empty-state must render when errors is undefined,
  // not only when it is an explicit empty array.
  it('renders the empty-state when errors is undefined (not loading)', () => {
    errorsState.current = { errors: undefined, isLoading: false, error: null, refetch: vi.fn(), logError: vi.fn(), resolveError: vi.fn() };
    wrap(<ErrorLogsTable />);
    expect(screen.getByText('No errors logged')).toBeTruthy();
  });

  it('renders the empty-state when errors is an empty array', () => {
    errorsState.current = { errors: [], isLoading: false, error: null, refetch: vi.fn(), logError: vi.fn(), resolveError: vi.fn() };
    wrap(<ErrorLogsTable />);
    expect(screen.getByText('No errors logged')).toBeTruthy();
  });

  it('renders a retryable failure instead of the clean empty state', () => {
    const refetch = vi.fn();
    errorsState.current = { errors: undefined, isLoading: false, error: new Error('logs unavailable'), refetch, logError: vi.fn(), resolveError: vi.fn() };
    wrap(<ErrorLogsTable />);
    expect(screen.getByText('logs unavailable')).toBeTruthy();
    expect(screen.queryByText('No errors logged')).toBeNull();
    screen.getByText('logs unavailable').click();
    expect(refetch).toHaveBeenCalled();
  });
});
