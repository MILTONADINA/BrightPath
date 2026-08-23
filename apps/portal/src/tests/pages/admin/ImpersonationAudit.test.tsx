import { describe, it, expect, vi } from 'vitest';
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

const impersonationMocks = vi.hoisted(() => ({
  logs: [{
    id: 'session-1',
    impersonator_id: 'admin-1',
    impersonator_name: 'Ada Admin',
    target_user_id: 'student-1',
    target_user_name: 'Tari Student',
    tenant_id: 'tenant-1',
    reason: 'Resolve enrollment issue',
    started_at: '2026-07-31T10:00:00.000Z',
    ended_at: '2026-07-31T10:15:00.000Z',
    actions_performed: 2,
  }],
  stats: {
    total_sessions: 12,
    active_sessions: 2,
    unique_impersonators: 3,
    unique_targets: 8,
    avg_session_duration_minutes: 14.5,
  },
}));

vi.mock('@/hooks/useImpersonationAudit', () => ({
  useImpersonationAudit: () => ({ data: impersonationMocks.logs, isLoading: false, isPending: false, error: null, canAudit: true, refetch: vi.fn() }),
  useImpersonationStats: () => ({ data: impersonationMocks.stats, isPending: false, error: null, canAudit: true, refetch: vi.fn() }),
  useEndImpersonation: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ sx: _sx, ...props }: any) => <input data-testid="input" {...props} />
}));

import ImpersonationAuditPage from '@/pages/admin/ImpersonationAudit';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ImpersonationAuditPage', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ImpersonationAuditPage />);
    expect(container).toBeTruthy();
  });

  it('renders canonical flat identities and snake-case statistics', () => {
    wrap(<ImpersonationAuditPage />);

    expect(screen.getByText('Ada Admin')).toBeTruthy();
    expect(screen.getByText('Tari Student')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('14.5 min')).toBeTruthy();
  });

  it('searches canonical actor and target names', () => {
    wrap(<ImpersonationAuditPage />);

    fireEvent.change(screen.getByPlaceholderText(/search/i), {
      target: { value: 'Tari Student' },
    });

    expect(screen.getByText('Resolve enrollment issue')).toBeTruthy();
  });
});
