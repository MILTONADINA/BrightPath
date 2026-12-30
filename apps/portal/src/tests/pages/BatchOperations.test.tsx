import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const hook = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));
vi.mock('@/hooks/useBatchOperations', () => ({ useBatchOperations: () => ({ operations: [], isLoading: false, error: hook.error, refetch: hook.refetch, cancelBatchOperation: vi.fn() }) }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ retry }: any) => <button onClick={retry}>Retry batches</button> }));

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

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

import BatchOperations from '@/pages/BatchOperations';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BatchOperations', () => {
  beforeEach(() => { vi.clearAllMocks(); hook.error = null; });
  it('shows the Batch Operations heading and "No batch operations" when the history is empty', () => {
    const { getByRole, getByText, queryByRole } = wrap(<BatchOperations />);
    expect(getByRole('heading', { level: 1, name: /Batch Operations/ })).toBeInTheDocument();
    expect(getByText('No batch operations')).toBeInTheDocument();
    expect(queryByRole('button', { name: 'Retry batches' })).toBeNull();
  });

  it('renders a retryable outage instead of an empty operation history', () => {
    hook.error = new Error('batch read unavailable');
    wrap(<BatchOperations />);
    expect(screen.queryByText('No batch operations')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry batches' }));
    expect(hook.refetch).toHaveBeenCalledOnce();
  });
});
