/**
 * R120-21 — INV-TRUTH-001 (an error MUST NOT be rendered as data).
 *
 * With `logs === undefined` the page printed "Recent Activity (0)" over a blank
 * tbody: `logs?.length === 0` is false for undefined, so even the "No audit logs
 * found" row was skipped. To a platform operator that reads as "nothing has
 * happened on this platform" — a security statement — when in fact the
 * /platform/audit-logs/search read failed (a 5xx, or the cursor-walk guard in
 * pagination.ts, which rejects without any toast at all).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const state = vi.hoisted(() => ({ isLogsError: true, logs: undefined as unknown, refetchLogs: vi.fn() }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, roles: [{ role: 'platform_admin' }], hasRole: () => true, isLoading: false, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/usePlatformAuditLogs', () => ({
  usePlatformAuditLogs: () => ({
    filters: { action: '', entity_type: '', tenant_id: '', user_id: '', dateFrom: '', dateTo: '', search: '' },
    setFilters: vi.fn(),
    selectedLog: null,
    setSelectedLog: vi.fn(),
    showFilters: false,
    toggleFilters: vi.fn(),
    logs: state.logs,
    isLoading: false,
    isLogsError: state.isLogsError,
    logsError: state.isLogsError ? new Error('Request failed with status code 503') : null,
    refetchLogs: state.refetchLogs,
    uniqueActions: [],
    uniqueEntityTypes: [],
    handleExport: vi.fn(),
    clearFilters: vi.fn(),
    hasActiveFilters: false,
  }),
}));

vi.mock('@/pages/platform/AuditLogDetailDialog', () => ({
  AuditLogDetailDialog: () => <div data-testid="AuditLogDetailDialog" />,
}));

import PlatformAuditLogs from '@/pages/platform/PlatformAuditLogs';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>,
  );
};

describe('PlatformAuditLogs outage rendering (R120-21)', () => {
  beforeEach(() => {
    state.isLogsError = true;
    state.logs = undefined;
    state.refetchLogs.mockClear();
  });

  it('does not publish a "(0)" activity count for a failed read', () => {
    const { container } = wrap(<PlatformAuditLogs />);

    expect(container.textContent).toContain('Recent Activity');
    expect(container.textContent).not.toContain('Recent Activity (0)');
  });

  it('renders a retryable error state instead of a blank table', () => {
    wrap(<PlatformAuditLogs />);

    expect(screen.queryByText('No audit logs found')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();

    const retry = screen.getByRole('button', { name: /retry/i });
    fireEvent.click(retry);
    expect(state.refetchLogs).toHaveBeenCalled();
  });

  it('still shows the genuine empty state and a real count when the read succeeds', () => {
    state.isLogsError = false;
    state.logs = [];
    const { container } = wrap(<PlatformAuditLogs />);

    expect(container.textContent).toContain('Recent Activity (0)');
    expect(screen.getByText('No audit logs found')).toBeTruthy();
  });
});
