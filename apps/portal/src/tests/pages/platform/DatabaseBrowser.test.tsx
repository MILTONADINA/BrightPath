import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { ReactNode } from 'react';

type Row = Record<string, unknown>;
type TableData = { rows: Row[]; total: number };
type ToastArg = { title: string; description?: string; variant?: string };

const state = vi.hoisted(() => ({
  data: undefined as TableData | undefined,
  isLoading: false,
  isError: false,
  calls: [] as Array<[string, number, number]>,
  refetch: vi.fn<() => Promise<void>>(),
  toast: vi.fn<(arg: ToastArg) => void>(),
  downloadCsv: vi.fn<(rows: unknown[][], filename: string, options: { lineEnding: string }) => void>(),
}));

vi.mock('@/hooks/useDatabaseBrowser', () => ({
  useDatabaseBrowser: (table: string, page: number, pageSize: number) => {
    state.calls.push([table, page, pageSize]);
    return { data: state.data, isLoading: state.isLoading, isError: state.isError, refetch: state.refetch };
  },
}));

vi.mock('@/hooks/useToast', () => {
  const api = { toast: state.toast };
  return { useToast: () => api };
});

vi.mock('@/lib/exports/portal-export', () => ({ downloadCsv: state.downloadCsv }));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div data-testid="layout">{children}</div>,
}));

import DatabaseBrowser from '@/pages/platform/DatabaseBrowser';

const nairobi: Row = { id: 't-1', name: 'Nairobi Academy', active: true, country: 'KE', notes: null };
const accra: Row = { id: 't-2', name: 'Accra High', active: false, country: 'GH', notes: 'x'.repeat(60) };

function lastCall() {
  return state.calls[state.calls.length - 1];
}

beforeEach(() => {
  state.data = { rows: [nairobi, accra], total: 2 };
  state.isLoading = false;
  state.isError = false;
  state.calls = [];
  state.refetch.mockReset();
  state.refetch.mockResolvedValue(undefined);
  state.toast.mockReset();
  state.downloadCsv.mockReset();
});

describe('DatabaseBrowser', () => {
  it('reads page 0 of the tenants table with a page size of 25 by default', () => {
    render(<DatabaseBrowser />);
    expect(state.calls[0]).toEqual(['tenants', 0, 25]);
    expect(screen.getByRole('heading', { name: 'Database Browser' })).toBeInTheDocument();
    expect(screen.getByText('Read-Only Access')).toBeInTheDocument();
  });

  it('shows a progress indicator and no table while loading', () => {
    state.isLoading = true;
    state.data = undefined;
    render(<DatabaseBrowser />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows the load-failure message, not "No records found", when the read fails', () => {
    state.isError = true;
    state.data = undefined;
    render(<DatabaseBrowser />);
    expect(screen.getByText('Failed to load this table. It may not be available for browsing.')).toBeInTheDocument();
    expect(screen.queryByText('No records found')).toBeNull();
  });

  it('shows "No records found" for an empty table', () => {
    state.data = { rows: [], total: 0 };
    render(<DatabaseBrowser />);
    expect(screen.getByText('No records found')).toBeInTheDocument();
    expect(screen.getByText(/0 total records/)).toBeInTheDocument();
  });

  it('renders column headers from the first row and formats null, boolean and long values', () => {
    render(<DatabaseBrowser />);
    const table = screen.getByRole('table');
    ['id', 'name', 'active', 'country', 'notes'].forEach((col) =>
      expect(within(table).getByRole('columnheader', { name: col })).toBeInTheDocument(),
    );
    const [, first, second] = within(table).getAllByRole('row');
    expect(within(first).getByText('Nairobi Academy')).toBeInTheDocument();
    expect(within(first).getByText('✓')).toBeInTheDocument();
    expect(within(first).getByText('—')).toBeInTheDocument();
    expect(within(second).getByText('✗')).toBeInTheDocument();
    expect(within(second).getByText(`${'x'.repeat(50)}...`)).toBeInTheDocument();
    expect(screen.getByText(/All institutions • 2 total records/)).toBeInTheDocument();
  });

  it('shows at most 8 columns and summarises the rest', () => {
    const wide: Row = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`c${i}`, `v${i}`]));
    state.data = { rows: [wide], total: 1 };
    render(<DatabaseBrowser />);
    expect(screen.getByRole('columnheader', { name: 'c7' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'c8' })).toBeNull();
    expect(screen.getByRole('columnheader', { name: '+2 more' })).toBeInTheDocument();
  });

  it('filters the visible rows by the search text across all values', () => {
    render(<DatabaseBrowser />);
    fireEvent.change(screen.getByPlaceholderText('Search...'), { target: { value: 'gh' } });
    expect(screen.getByText('Accra High')).toBeInTheDocument();
    expect(screen.queryByText('Nairobi Academy')).toBeNull();
    fireEvent.change(screen.getByPlaceholderText('Search...'), { target: { value: 'zzz' } });
    expect(screen.getByText('No records found')).toBeInTheDocument();
  });

  it('switching table reads page 0 of that table and clears the search', () => {
    render(<DatabaseBrowser />);
    fireEvent.change(screen.getByPlaceholderText('Search...'), { target: { value: 'gh' } });
    fireEvent.click(screen.getByRole('button', { name: 'students' }));
    expect(lastCall()).toEqual(['students', 0, 25]);
    expect(screen.getByPlaceholderText('Search...')).toHaveValue('');
    expect(screen.getByText(/Student records/)).toBeInTheDocument();
  });

  it('paginates by reading the next and previous pages', () => {
    state.data = { rows: [nairobi], total: 60 };
    render(<DatabaseBrowser />);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByText('Showing 1 - 25 of 60')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(lastCall()).toEqual(['tenants', 1, 25]);
    expect(screen.getByText('Showing 26 - 50 of 60')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(lastCall()).toEqual(['tenants', 2, 25]);
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(lastCall()).toEqual(['tenants', 1, 25]);
  });

  it('disables Next when every record fits on one page', () => {
    render(<DatabaseBrowser />);
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('Refresh refetches the current table', () => {
    render(<DatabaseBrowser />);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(state.refetch).toHaveBeenCalledTimes(1);
  });

  it('exports the loaded rows to <table>_export.csv with a header row', () => {
    render(<DatabaseBrowser />);
    fireEvent.click(screen.getByRole('button', { name: /export csv/i }));
    expect(state.downloadCsv).toHaveBeenCalledWith(
      [
        ['id', 'name', 'active', 'country', 'notes'],
        ['t-1', 'Nairobi Academy', true, 'KE', null],
        ['t-2', 'Accra High', false, 'GH', 'x'.repeat(60)],
      ],
      'tenants_export.csv',
      { lineEnding: '\n' },
    );
    expect(state.toast).toHaveBeenCalledWith({ title: 'Exported to CSV', description: '2 rows' });
  });

  it('refuses to export an empty table and downloads nothing', () => {
    state.data = { rows: [], total: 0 };
    render(<DatabaseBrowser />);
    fireEvent.click(screen.getByRole('button', { name: /export csv/i }));
    expect(state.downloadCsv).not.toHaveBeenCalled();
    expect(state.toast).toHaveBeenCalledWith({ title: 'No data to export', variant: 'destructive' });
  });
});
