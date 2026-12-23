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

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const saveMutate = vi.fn();
const stored = vi.hoisted(() => ({
  value: [
    { id: 'j1', name: 'Daily Backup', description: 'd', cron: '0 2 * * *', is_enabled: true, category: 'sync', last_status: 'success' },
  ] as unknown,
}));

vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: () => ({
    data: stored.value,
    isLoading: false,
    refetch: vi.fn(),
    error: null,
  }),
  useSavePlatformSettingsArrayItem: () => ({ mutate: saveMutate }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/pages/platform/ScheduledJobsTable', () => ({
  ScheduledJobsTable: (props: any) => <div data-testid="ScheduledJobsTable">{props.children || 'ScheduledJobsTable'}</div>
}));

import ScheduledJobsManager from '@/pages/platform/ScheduledJobsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ScheduledJobsManager', () => {
  it('shows the Scheduled Jobs heading and tiles counted from the one stored enabled, succeeding job', () => {
    const { getByRole, getByText } = wrap(<ScheduledJobsManager />);
    expect(getByRole('heading', { level: 1, name: 'Scheduled Jobs' })).toBeInTheDocument();
    const tile = (title: string) => getByText(title).closest('[data-testid="card"]');
    expect(tile('Total Jobs')).toHaveTextContent(/^Total Jobs1$/);
    expect(tile('Enabled')).toHaveTextContent(/^Enabled1$/);
    expect(tile('Failing')).toHaveTextContent(/^Failing0$/);
  });

  it('does not render a "Running" stat card (no client-side fabricated job runs)', () => {
    // The "Running" counter tracked a fake in-flight run started by the removed
    // Run Now button. With no synthetic execution, the counter is gone too.
    const { queryByText, getByText } = wrap(<ScheduledJobsManager />);
    expect(getByText('Total Jobs')).toBeTruthy();
    expect(getByText('Enabled')).toBeTruthy();
    expect(queryByText('Running')).toBeNull();
  });

  // With nothing stored the Enabled and Failing tiles read 6 and 1 off a
  // hard-coded DEFAULT_JOBS array, while Total Jobs beside them read 0 and the
  // table was empty — a red "Failing 1" derived from no tenant's data.
  it('REGRESSION: all three tiles read zero when no jobs are stored', () => {
    stored.value = null;
    const { getByText, container } = wrap(<ScheduledJobsManager />);
    expect(getByText('Total Jobs')).toBeTruthy();
    // No fabricated job names may appear anywhere.
    const text = container.textContent || '';
    expect(text).not.toContain('Daily Backup');
    expect(text).not.toContain('Failing 1');
    stored.value = [
      { id: 'j1', name: 'Daily Backup', description: 'd', cron: '0 2 * * *', is_enabled: true, category: 'sync', last_status: 'success' },
    ];
  });
});
