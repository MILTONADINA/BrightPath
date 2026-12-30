import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { ScheduledJobsTable } from '@/pages/platform/ScheduledJobsTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleJobs = [
  {
    id: 'j1',
    name: 'Daily Backup',
    description: 'Automated database backup',
    cron: '0 2 * * *',
    is_enabled: true,
    category: 'sync' as const,
    last_status: 'success' as const,
  },
];

describe('ScheduledJobsTable', () => {
  it('renders a job row (cron, unset next/last run, status) and toggles it by id', () => {
    const onToggle = vi.fn();
    const getCategoryColor = vi.fn(() => 'secondary' as const);
    const { getByText, getByRole, getAllByTestId } = wrap(
      <ScheduledJobsTable
        jobs={[{ ...sampleJobs[0], is_enabled: false, last_status: undefined, next_run: null, last_run: null }]}
        onToggle={onToggle}
        getCategoryColor={getCategoryColor}
      />
    );
    expect(getByText('Background Jobs')).toBeTruthy();
    expect(getAllByTestId('tablerow')).toHaveLength(2);
    expect(getByText('Automated database backup')).toBeTruthy();
    expect(getByText('0 2 * * *')).toBeTruthy();
    expect(getByText('—')).toBeTruthy();
    expect(getByText('Never')).toBeTruthy();
    expect(getByText('pending')).toBeTruthy();
    expect(getByText('sync')).toBeTruthy();
    expect(getCategoryColor).toHaveBeenCalledWith('sync');
    fireEvent.click(getByRole('button', { name: 'Enable Daily Backup' }));
    expect(onToggle).toHaveBeenCalledExactlyOnceWith('j1');
  });

  it('does not expose a "Run Now" action that fabricates job execution', () => {
    // The Run Now button previously faked a 3s sleep then persisted a synthetic
    // "success" status. It is removed until a real backend trigger exists, so a
    // platform admin can never get a success record for work that did not run.
    const { queryByLabelText, getByText } = wrap(
      <ScheduledJobsTable jobs={sampleJobs as any} onToggle={vi.fn()} getCategoryColor={() => 'default'} />
    );
    expect(getByText('Daily Backup')).toBeTruthy();
    expect(queryByLabelText(/Run Daily Backup now/i)).toBeNull();
    // The enable/disable toggle (real persisted state) is still present.
    expect(queryByLabelText(/Disable Daily Backup/i)).not.toBeNull();
  });
});
