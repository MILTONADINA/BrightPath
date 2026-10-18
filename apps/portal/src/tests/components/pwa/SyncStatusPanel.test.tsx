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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useOfflineSync', () => ({
  useOfflineSync: () => ({
    isOnline: false,
    queuedOperations: [
      { id: 'op1', type: 'create', table: 'students', data: {}, timestamp: new Date().toISOString(), status: 'pending', retryCount: 0 },
      // Canonical status is "conflicted" (not "conflict"); this op must surface
      // in the Conflicts summary card. Guards against the status-literal regression.
      { id: 'op2', type: 'update', table: 'grades', data: { id: 'g1' }, timestamp: new Date().toISOString(), status: 'conflicted', retryCount: 0 },
    ],
    pendingCount: 1,
    isSyncing: false,
    syncQueue: vi.fn(),
    conflictDialog: null,
    resolveConflict: vi.fn(),
    clearConflictDialog: vi.fn(),
  }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => <div data-testid="dialog">{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
  DialogTrigger: ({ children, asChild, ...props }: any) => <div data-testid="dialogtrigger" {...props}>{children}</div>,
}));

vi.mock('@/components/offline/ConflictResolutionDialog', () => ({
  ConflictResolutionDialog: () => <div data-testid="conflict-resolution-dialog" />,
}));

vi.mock('@/components/pwa/SyncOperationsList', () => ({
  SyncOperationsList: () => <div data-testid="sync-operations-list" />,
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

// The source uses a dynamic import("@/lib/offlineQueue") without /offline/ — mock it
vi.mock('@/lib/offlineQueue', () => ({
  offlineQueue: {
    getAll: vi.fn().mockResolvedValue([]),
    updateOperationStatus: vi.fn().mockResolvedValue(undefined),
  },
}), { virtual: true });

vi.mock('lucide-react', () => ({ default: () => <svg /> }));

import { SyncStatusPanel } from '@/components/pwa/SyncStatusPanel';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SyncStatusPanel', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<SyncStatusPanel />);
    expect(container).toBeTruthy();
  });

  it('renders when offline with pending count', () => {
    wrap(<SyncStatusPanel />);
    expect(screen.getByText('Offline')).toBeTruthy();
  });

  it('renders dialog trigger button', () => {
    wrap(<SyncStatusPanel />);
    expect(screen.getByTestId('dialogtrigger')).toBeTruthy();
  });

  it('renders sync operations list', () => {
    wrap(<SyncStatusPanel />);
    expect(screen.getByTestId('sync-operations-list')).toBeTruthy();
  });

  it('renders dialog content', () => {
    wrap(<SyncStatusPanel />);
    expect(screen.getByTestId('dialogcontent')).toBeTruthy();
  });

  it('surfaces "conflicted" status ops in the Conflicts summary', () => {
    // Regression: the filter previously matched the non-canonical "conflict",
    // so conflicted ops never rendered. The Conflicts card only appears when
    // at least one op has status "conflicted".
    wrap(<SyncStatusPanel />);
    expect(screen.getByText('Conflicts')).toBeTruthy();
  });
});
