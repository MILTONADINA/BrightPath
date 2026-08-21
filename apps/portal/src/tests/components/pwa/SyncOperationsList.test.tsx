import { describe, it, expect, vi } from 'vitest';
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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('date-fns', () => ({
  format: vi.fn().mockReturnValue('Jan 1, 10:00 AM'),
}));

vi.mock('@/lib/offline/offlineQueue', () => ({
  offlineQueue: {
    getAll: vi.fn().mockResolvedValue([]),
    updateOperationStatus: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('lucide-react', () => ({ default: () => <svg /> }));

import { SyncOperationsList } from '@/components/pwa/SyncOperationsList';
import type { QueuedOperation } from '@/lib/offline/offlineQueue';

const makeOp = (overrides: Partial<any> = {}): any => ({
  id: 'op1',
  type: 'create',
  table: 'students',
  data: {},
  timestamp: new Date().toISOString(),
  status: 'pending',
  retries: 0,
  retryCount: 0,
  ...overrides,
});

const defaultProps = {
  failedOperations: [],
  conflictedOperations: [],
  pendingOperations: [],
  onRetrySync: vi.fn(),
  onResolveConflict: vi.fn(),
  getOperationLabel: (op: QueuedOperation) => `${op.type} ${op.table}`,
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SyncOperationsList', () => {
  it('renders without crashing with empty lists', () => {
    const { container } = wrap(<SyncOperationsList {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders nothing when all lists are empty', () => {
    const { container } = wrap(<SyncOperationsList {...defaultProps} />);
    expect(container.textContent).toBe('');
  });

  it('renders pending operations card when pendingOperations present', () => {
    const ops = [makeOp({ id: 'p1', status: 'pending' })];
    wrap(<SyncOperationsList {...defaultProps} pendingOperations={ops} />);
    expect(screen.getByText('Pending Changes')).toBeTruthy();
  });

  it('renders pending operation label', () => {
    const ops = [makeOp({ id: 'p1', type: 'create', table: 'students', status: 'pending' })];
    wrap(<SyncOperationsList {...defaultProps} pendingOperations={ops} />);
    expect(screen.getByText('create students')).toBeTruthy();
  });

  it('renders Pending badge for pending operations', () => {
    const ops = [makeOp({ id: 'p1', status: 'pending' })];
    wrap(<SyncOperationsList {...defaultProps} pendingOperations={ops} />);
    expect(screen.getByText('Pending')).toBeTruthy();
  });

  it('renders failed operations card', () => {
    const ops = [makeOp({ id: 'f1', status: 'failed', error: 'Network error' })];
    wrap(<SyncOperationsList {...defaultProps} failedOperations={ops} />);
    expect(screen.getByText("Failed to Sync")).toBeTruthy();
  });

  it('renders failed operation error message', () => {
    const ops = [makeOp({ id: 'f1', status: 'failed', error: 'Network error' })];
    wrap(<SyncOperationsList {...defaultProps} failedOperations={ops} />);
    expect(screen.getByText('Network error')).toBeTruthy();
  });

  it('renders Retry button for failed operations', () => {
    const ops = [makeOp({ id: 'f1', status: 'failed' })];
    wrap(<SyncOperationsList {...defaultProps} failedOperations={ops} />);
    expect(screen.getByText('Retry')).toBeTruthy();
  });

  it('calls onRetrySync when Retry clicked', () => {
    const onRetrySync = vi.fn();
    const ops = [makeOp({ id: 'f1', status: 'failed' })];
    wrap(<SyncOperationsList {...defaultProps} failedOperations={ops} onRetrySync={onRetrySync} />);
    fireEvent.click(screen.getByText('Retry'));
    expect(onRetrySync).toHaveBeenCalled();
  });

  it('renders conflicted operations card', () => {
    const ops = [makeOp({ id: 'c1', status: 'conflict' })];
    wrap(<SyncOperationsList {...defaultProps} conflictedOperations={ops} />);
    expect(screen.getByText('Conflicts Detected')).toBeTruthy();
  });

  it('renders Keep Server and Keep Mine buttons for conflicts', () => {
    const ops = [makeOp({ id: 'c1', status: 'conflict' })];
    wrap(<SyncOperationsList {...defaultProps} conflictedOperations={ops} />);
    expect(screen.getByText('Keep Server')).toBeTruthy();
    expect(screen.getByText('Keep Mine')).toBeTruthy();
  });

  it('calls onResolveConflict with server-wins when Keep Server clicked', () => {
    const onResolveConflict = vi.fn();
    const ops = [makeOp({ id: 'c1', status: 'conflict' })];
    wrap(<SyncOperationsList {...defaultProps} conflictedOperations={ops} onResolveConflict={onResolveConflict} />);
    fireEvent.click(screen.getByText('Keep Server'));
    expect(onResolveConflict).toHaveBeenCalledWith('c1', 'server-wins');
  });

  it('calls onResolveConflict with client-wins when Keep Mine clicked', () => {
    const onResolveConflict = vi.fn();
    const ops = [makeOp({ id: 'c1', status: 'conflict' })];
    wrap(<SyncOperationsList {...defaultProps} conflictedOperations={ops} onResolveConflict={onResolveConflict} />);
    fireEvent.click(screen.getByText('Keep Mine'));
    expect(onResolveConflict).toHaveBeenCalledWith('c1', 'client-wins');
  });
});
