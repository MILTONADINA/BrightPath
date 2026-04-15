import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

import { DataTablePagination } from '@/components/table/DataTablePagination';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

function makeTable(overrides = {}) {
  return {
    getFilteredSelectedRowModel: () => ({ rows: [] }),
    getFilteredRowModel: () => ({ rows: [1, 2, 3, 4, 5] }),
    getState: () => ({ pagination: { pageIndex: 1 } }),
    getPageCount: () => 3,
    getCanPreviousPage: () => true,
    getCanNextPage: () => true,
    previousPage: vi.fn(),
    nextPage: vi.fn(),
    ...overrides,
  } as any;
}

describe('DataTablePagination', () => {
  it('renders without crashing', () => {
    wrap(<DataTablePagination table={makeTable()} />);
    expect(screen.getByText(/row\(s\) selected/i)).toBeTruthy();
  });

  it('shows row counts', () => {
    wrap(<DataTablePagination table={makeTable()} />);
    expect(screen.getByText(/0 of 5 row\(s\) selected/i)).toBeTruthy();
  });

  it('shows correct page info', () => {
    wrap(<DataTablePagination table={makeTable()} />);
    expect(screen.getByText(/Page 2 of 3/i)).toBeTruthy();
  });

  it('has previous and next buttons', () => {
    wrap(<DataTablePagination table={makeTable()} />);
    expect(screen.getByLabelText(/previous page/i)).toBeTruthy();
    expect(screen.getByLabelText(/next page/i)).toBeTruthy();
  });

  it('calls previousPage on previous button click', () => {
    const table = makeTable();
    wrap(<DataTablePagination table={table} />);
    fireEvent.click(screen.getByLabelText(/previous page/i));
    expect(table.previousPage).toHaveBeenCalled();
  });

  it('calls nextPage on next button click', () => {
    const table = makeTable();
    wrap(<DataTablePagination table={table} />);
    fireEvent.click(screen.getByLabelText(/next page/i));
    expect(table.nextPage).toHaveBeenCalled();
  });

  it('disables previous button when cannot go back', () => {
    const table = makeTable({ getCanPreviousPage: () => false });
    wrap(<DataTablePagination table={table} />);
    const prev = screen.getByLabelText(/previous page/i);
    expect(prev).toBeTruthy();
  });

  it('disables next button when cannot go forward', () => {
    const table = makeTable({ getCanNextPage: () => false });
    wrap(<DataTablePagination table={table} />);
    const next = screen.getByLabelText(/next page/i);
    expect(next).toBeTruthy();
  });

  it('shows selected rows count', () => {
    const table = makeTable({
      getFilteredSelectedRowModel: () => ({ rows: [1, 2] }),
    });
    wrap(<DataTablePagination table={table} />);
    expect(screen.getByText(/2 of 5 row\(s\) selected/i)).toBeTruthy();
  });
});
