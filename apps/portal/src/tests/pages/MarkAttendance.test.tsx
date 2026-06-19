import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useAttendance', () => ({
  useAttendance: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useEnrollments', () => ({
  useClassEnrollments: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

// Capture the options MarkAttendance passes into useAttendanceConflicts so we
// can assert the REAL offline queue is wired (regression for R4-01: a no-op
// queueOperation stub silently discarded offline attendance).
const capturedConflictOptions: { current: any } = { current: null };
vi.mock('@/hooks/useAttendanceConflicts', () => ({
  useAttendanceConflicts: (opts: any) => {
    capturedConflictOptions.current = opts;
    return { data: [], isLoading: false, error: null, conflictDialogOpen: false, conflictData: null, handleSave: vi.fn(), handleConflictResolution: vi.fn(), setConflictDialogOpen: vi.fn(), setSessionId: vi.fn() };
  }
}));

// Real offline-sync hook is mocked so we can verify MarkAttendance forwards its
// queueOperation (not a `void op` no-op) and avoid touching IndexedDB in jsdom.
const realQueueOperation = vi.fn().mockResolvedValue('op-id-1');
vi.mock('@/hooks/useOfflineSync', () => ({
  useOfflineSync: () => ({ isOnline: false, queueOperation: realQueueOperation, pendingCount: 3 }),
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/attendance/ConflictResolutionDialog', () => ({
  ConflictResolutionDialog: ({ children, ...props }: any) => <div data-testid="conflictresolutiondialog" {...props}>{children}</div>
}));

vi.mock('@/pages/MarkAttendanceTable', () => ({
  AttendanceTable: (props: any) => <div data-testid="AttendanceTable">{props.children || 'AttendanceTable'}</div>,
  AttendanceStatsCards: (props: any) => <div data-testid="AttendanceStatsCards">{props.children || 'AttendanceStatsCards'}</div>
}));

import MarkAttendance from '@/pages/MarkAttendance';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MarkAttendance', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<MarkAttendance />);
    expect(container).toBeTruthy();
  });

  // R4-01 regression: MarkAttendance must wire the REAL useOfflineSync queue
  // into useAttendanceConflicts, not a discarding `(op) => { void op; }` stub.
  it('wires the real offline queue into useAttendanceConflicts (not a no-op)', () => {
    wrap(<MarkAttendance />);
    expect(capturedConflictOptions.current).toBeTruthy();
    // isOnline / pendingCount come straight from the real hook, not hardcoded.
    expect(capturedConflictOptions.current.isOnline).toBe(false);
    expect(capturedConflictOptions.current.pendingCount).toBe(3);

    // Invoking the forwarded queueOperation must reach the real hook's
    // queueOperation — the old stub swallowed the op and persisted nothing.
    capturedConflictOptions.current.queueOperation({ type: 'create', table: 'attendance_records', data: [{ student_id: 's1' }] });
    expect(realQueueOperation).toHaveBeenCalledWith({ type: 'create', table: 'attendance_records', data: [{ student_id: 's1' }] });
  });
});
