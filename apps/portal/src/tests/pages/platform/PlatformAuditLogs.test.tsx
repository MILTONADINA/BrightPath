import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { PlatformAuditLogEntry } from '@/lib/api/platform';
import type { AuditLogFilters } from '@/hooks/usePlatformAuditLogs';

const EMPTY: AuditLogFilters = { action: '', entity_type: '', tenant_id: '', user_id: '', dateFrom: '', dateTo: '', search: '' };

const hook = vi.hoisted(() => ({
  filters: { action: '', entity_type: '', tenant_id: '', user_id: '', dateFrom: '', dateTo: '', search: '' },
  showFilters: false,
  logs: undefined as PlatformAuditLogEntry[] | undefined,
  isLoading: false,
  isLogsError: false,
  logsError: null as Error | null,
  selectedLog: null as PlatformAuditLogEntry | null,
  uniqueActions: [] as string[],
  uniqueEntityTypes: [] as string[],
  setFilters: vi.fn<(f: AuditLogFilters) => void>(),
  setSelectedLog: vi.fn<(log: PlatformAuditLogEntry | null) => void>(),
  toggleFilters: vi.fn<() => void>(),
  refetchLogs: vi.fn<() => Promise<unknown>>(),
  handleExport: vi.fn<() => Promise<void>>(),
  clearFilters: vi.fn<() => void>(),
}));

vi.mock('@/hooks/usePlatformAuditLogs', () => ({
  usePlatformAuditLogs: () => ({
    ...hook,
    hasActiveFilters: Object.values(hook.filters).some((v) => v !== ''),
  }),
}));

import PlatformAuditLogs from '@/pages/platform/PlatformAuditLogs';

const tenantLog: PlatformAuditLogEntry = {
  id: 'log-1',
  tenant_id: 'aaaaaaaa-1111-2222-3333-444444444444',
  user_id: 'bbbbbbbb-1111-2222-3333-444444444444',
  action: 'tenant.restrict',
  entity_type: 'tenant',
  entity_id: 'cccccccc-1111-2222-3333-444444444444',
  old_values: null,
  new_values: null,
  metadata: null,
  ip_address: '10.0.0.7',
  user_agent: null,
  created_at: '2026-03-04T05:06:07',
};
const systemLog: PlatformAuditLogEntry = {
  ...tenantLog,
  id: 'log-2',
  tenant_id: '',
  user_id: null,
  action: 'plan.update',
  entity_type: null,
  entity_id: null,
  ip_address: '10.0.0.9',
  payload_redacted: true,
};

beforeEach(() => {
  hook.filters = { ...EMPTY };
  hook.showFilters = false;
  hook.logs = undefined;
  hook.isLoading = false;
  hook.isLogsError = false;
  hook.logsError = null;
  hook.selectedLog = null;
  hook.uniqueActions = [];
  hook.uniqueEntityTypes = [];
  for (const fn of [hook.setFilters, hook.setSelectedLog, hook.toggleFilters, hook.refetchLogs, hook.handleExport, hook.clearFilters]) fn.mockReset();
  hook.refetchLogs.mockResolvedValue(undefined);
  hook.handleExport.mockResolvedValue(undefined);
});

describe('PlatformAuditLogs', () => {
  it('shows a progress indicator and no count or empty message while logs load', () => {
    hook.isLoading = true;
    render(<PlatformAuditLogs />);
    expect(screen.getByRole('heading', { name: 'Audit Logs' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByText('Recent Activity')).toBeInTheDocument();
    expect(screen.queryByText('No audit logs found')).toBeNull();
  });

  it('shows an error with a retry, never an empty trail or a (0) count, when the read fails', () => {
    hook.isLogsError = true;
    hook.logsError = new Error('audit search 503');
    render(<PlatformAuditLogs />);
    expect(screen.queryByText('No audit logs found')).toBeNull();
    expect(screen.queryByText(/Recent Activity \(/)).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(hook.refetchLogs).toHaveBeenCalledTimes(1);
  });

  it('shows the empty message and disables Export when there are no logs', () => {
    hook.logs = [];
    render(<PlatformAuditLogs />);
    expect(screen.getByText('No audit logs found')).toBeInTheDocument();
    expect(screen.getByText('Recent Activity (0)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();
  });

  it('lists each log with timestamp, action, truncated ids, and redacted or real IP', () => {
    hook.logs = [tenantLog, systemLog];
    render(<PlatformAuditLogs />);
    expect(screen.getByText('Recent Activity (2)')).toBeInTheDocument();
    const [, first, second] = screen.getAllByRole('row');
    expect(within(first).getByText('2026-03-04 05:06:07')).toBeInTheDocument();
    expect(within(first).getByText('tenant.restrict')).toBeInTheDocument();
    expect(within(first).getByText('tenant')).toBeInTheDocument();
    expect(within(first).getByText('cccccccc...')).toBeInTheDocument();
    expect(within(first).getByText('bbbbbbbb...')).toBeInTheDocument();
    expect(within(first).getByText('aaaaaaaa...')).toBeInTheDocument();
    expect(within(first).getByText('10.0.0.7')).toBeInTheDocument();
    expect(within(second).getByText('plan.update')).toBeInTheDocument();
    expect(within(second).getByText('System')).toBeInTheDocument();
    expect(within(second).getByText('N/A')).toBeInTheDocument();
    expect(within(second).getByText('Redacted')).toBeInTheDocument();
    expect(within(second).queryByText('10.0.0.9')).toBeNull();
  });

  it('selects exactly the clicked log for the detail dialog', () => {
    hook.logs = [tenantLog, systemLog];
    render(<PlatformAuditLogs />);
    fireEvent.click(screen.getByText('plan.update'));
    expect(hook.setSelectedLog).toHaveBeenCalledWith(systemLog);
  });

  it('opens the detail dialog for the selected log and clears the selection on close', () => {
    hook.logs = [tenantLog];
    hook.selectedLog = tenantLog;
    render(<PlatformAuditLogs />);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Audit Log Details')).toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(hook.setSelectedLog).toHaveBeenCalledWith(null);
  });

  it('starts the snapshot export when Export is pressed with logs present', () => {
    hook.logs = [tenantLog];
    render(<PlatformAuditLogs />);
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    expect(hook.handleExport).toHaveBeenCalledTimes(1);
  });

  it('toggles the filter panel and hides it by default', () => {
    hook.logs = [];
    render(<PlatformAuditLogs />);
    expect(screen.queryByText('Filter Logs')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Filters/ }));
    expect(hook.toggleFilters).toHaveBeenCalledTimes(1);
  });

  it('writes typed search, user and tenant filters into the existing filter set', () => {
    hook.logs = [];
    hook.showFilters = true;
    hook.filters = { ...EMPTY, action: 'tenant.restrict' };
    render(<PlatformAuditLogs />);
    fireEvent.change(screen.getByPlaceholderText('Search actions, entities...'), { target: { value: 'restrict' } });
    expect(hook.setFilters).toHaveBeenLastCalledWith({ ...EMPTY, action: 'tenant.restrict', search: 'restrict' });
    fireEvent.change(screen.getByPlaceholderText('Filter by user ID'), { target: { value: 'user-9' } });
    expect(hook.setFilters).toHaveBeenLastCalledWith({ ...EMPTY, action: 'tenant.restrict', user_id: 'user-9' });
    fireEvent.change(screen.getByPlaceholderText('Filter by tenant ID'), { target: { value: 'tenant-9' } });
    expect(hook.setFilters).toHaveBeenLastCalledWith({ ...EMPTY, action: 'tenant.restrict', tenant_id: 'tenant-9' });
  });

  it('writes the chosen action from the loaded action list into the filters', () => {
    hook.logs = [];
    hook.showFilters = true;
    hook.uniqueActions = ['tenant.restrict', 'plan.update'];
    render(<PlatformAuditLogs />);
    fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
    fireEvent.click(screen.getByRole('option', { name: 'plan.update' }));
    expect(hook.setFilters).toHaveBeenLastCalledWith({ ...EMPTY, action: 'plan.update' });
  });

  it('counts active filters on the Filters button and clears them on request', () => {
    hook.logs = [];
    hook.showFilters = true;
    hook.filters = { ...EMPTY, action: 'plan.update', user_id: 'user-9' };
    render(<PlatformAuditLogs />);
    expect(within(screen.getByRole('button', { name: /^Filters/ })).getByText('2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Clear Filters/ }));
    expect(hook.clearFilters).toHaveBeenCalledTimes(1);
  });

  it('offers no Clear Filters button and no count when no filter is set', () => {
    hook.logs = [];
    hook.showFilters = true;
    render(<PlatformAuditLogs />);
    expect(screen.getByText('Filter Logs')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Clear Filters/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Filters/ })).toHaveTextContent(/^Filters$/);
  });
});
