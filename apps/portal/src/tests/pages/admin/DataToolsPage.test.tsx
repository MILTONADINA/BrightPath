/**
 * DataToolsPage tests — the REAL page is rendered.
 *
 * A previous revision vi.mock'd '@/pages/admin/DataToolsPage' and asserted on its
 * own stub, justified by a comment claiming `typedChecks`, `typedHistory` and
 * `passedChecks` were undefined. All three are declared inside the component
 * (page lines 26-30). Only the two data hooks are stubbed here.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { format } from 'date-fns';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const tools = vi.hoisted(() => ({
  history: {} as any,
  checks: {} as any,
}));

vi.mock('@/hooks/useDataTools', () => ({
  useImportHistory: () => tools.history,
  useDataHealthChecks: () => tools.checks,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry?: () => void }) => <button data-testid="history-error" onClick={retry}>{title}</button>,
}));

import DataToolsPage from '@/pages/admin/DataToolsPage';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const CHECKS = [
  { id: 'h1', check_name: 'Orphan enrolments', status: 'passed', message: 'None found' },
  { id: 'h2', check_name: 'Duplicate admission numbers', status: 'failed', message: '3 duplicates' },
  { id: 'h3', check_name: 'Missing guardians', status: 'ok', message: null },
  { id: 'h4', check_name: 'Stale fee balances', status: 'error', message: 'Recompute required' },
  { id: 'h5', check_name: 'Unmapped subjects', status: 'warning', message: '1 unmapped' },
];

const HISTORY = [
  {
    id: 'i1', import_type: 'students', file_name: 'term1-students.csv',
    records_total: 120, records_success: 118, records_failed: 2,
    created_at: '2026-02-10T09:30:00.000Z', status: 'completed',
  },
  {
    id: 'i2', import_type: 'staff', file_name: 'staff.csv',
    records_total: 20, records_success: 20, records_failed: 0,
    created_at: '2026-02-11T14:05:00.000Z', status: 'completed',
  },
];

const statCard = (label: string) => {
  const card = screen
    .getAllByText(label)
    .map((el) => el.closest('.MuiPaper-root'))
    .find((el): el is HTMLElement => el !== null);
  if (!card) throw new Error(`no stat card for ${label}`);
  return card.textContent ?? '';
};

beforeEach(() => {
  tools.history = { data: HISTORY, error: null, refetch: vi.fn() };
  tools.checks = { data: CHECKS, error: null, refetch: vi.fn() };
});

describe('DataToolsPage', () => {
  it('renders the real page header', () => {
    wrap(<DataToolsPage />);
    expect(screen.getByText('Data Tools')).toBeTruthy();
    expect(screen.getByText('Import data and run health checks')).toBeTruthy();
  });

  it('classifies health checks into passed and failed counts', () => {
    wrap(<DataToolsPage />);
    expect(statCard('Imports')).toContain('2');
    // passed + ok count as passed; failed + error count as issues; warning is neither.
    expect(statCard('Passed')).toContain('2');
    expect(statCard('Issues')).toContain('2');
    expect(screen.getByText('5 checks')).toBeTruthy();
  });

  it('renders a row per health check with its status badge', () => {
    wrap(<DataToolsPage />);
    const dup = screen.getByText('Duplicate admission numbers').closest('tr') as HTMLElement;
    expect(within(dup).getByText('3 duplicates')).toBeTruthy();
    expect(within(dup).getByText('failed')).toBeTruthy();
    // A check with no message renders a dash, not an empty cell.
    const missing = screen.getByText('Missing guardians').closest('tr') as HTMLElement;
    expect(within(missing).getByText('-')).toBeTruthy();
  });

  it('renders import history with record counts and failure annotation', () => {
    wrap(<DataToolsPage />);
    expect(screen.getByText('2 imports')).toBeTruthy();
    const row = screen.getByText('term1-students.csv').closest('tr') as HTMLElement;
    expect(within(row).getByText('students')).toBeTruthy();
    expect(within(row).getByText(format(new Date('2026-02-10T09:30:00.000Z'), 'MMM d, h:mm a'))).toBeTruthy();
    expect(row.textContent).toContain('118/120');
    expect(within(row).getByText('(2 failed)')).toBeTruthy();
    // A clean import carries no failure annotation.
    const clean = screen.getByText('staff.csv').closest('tr') as HTMLElement;
    expect(within(clean).queryByText(/failed\)/)).toBeNull();
  });

  it('shows both empty states when the hooks return nothing', () => {
    tools.history = { data: undefined, error: null, refetch: vi.fn() };
    tools.checks = { data: undefined, error: null, refetch: vi.fn() };
    wrap(<DataToolsPage />);
    expect(screen.getByText('No health checks')).toBeTruthy();
    expect(screen.getByText('No import history')).toBeTruthy();
    expect(screen.getByText('0 checks')).toBeTruthy();
    expect(screen.getByText('0 imports')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows a failed history read as unavailable instead of zero imports', () => {
    tools.history = { data: undefined, error: new Error('history outage'), refetch: vi.fn() };
    wrap(<DataToolsPage />);
    expect(screen.getByTestId('history-error')).toHaveTextContent('Failed to load import history');
    expect(statCard('Imports')).toContain('Unavailable');
    expect(screen.getByText('Import history unavailable')).toBeTruthy();
    expect(screen.queryByText('0 imports')).toBeNull();
    expect(screen.queryByText('No import history')).toBeNull();
  });

  it('REGRESSION INV-TRUTH-001: shows and retries a health-check outage before zero KPIs', () => {
    const refetch = vi.fn();
    tools.checks = { data: undefined, error: new Error('health checks unavailable'), refetch };
    wrap(<DataToolsPage />);

    expect(screen.getByTestId('history-error')).toHaveTextContent('Failed to load health checks');
    expect(screen.queryByText('No health checks')).toBeNull();
    expect(screen.queryByText('0 checks')).toBeNull();
    fireEvent.click(screen.getByTestId('history-error'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
