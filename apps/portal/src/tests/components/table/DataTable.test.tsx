import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size, 'aria-label': ariaLabel, ...props }: any) => (
    <button onClick={onClick} aria-label={ariaLabel} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ placeholder, value, onChange, 'aria-label': ariaLabel, role, ...props }: any) => (
    <input
      data-testid="search-input"
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      aria-label={ariaLabel}
      role={role}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, role, 'aria-label': ariaLabel, ...props }: any) => (
    <table role={role} aria-label={ariaLabel} data-testid="data-table" {...props}>{children}</table>
  ),
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableRow: ({ children, tabIndex, 'data-state': dataState, ...props }: any) => (
    <tr tabIndex={tabIndex} data-state={dataState} {...props}>{children}</tr>
  ),
  TableHead: ({ children, scope, onClick, ...props }: any) => (
    <th scope={scope} onClick={onClick} {...props}>{children}</th>
  ),
  TableCell: ({ children, colSpan, ...props }: any) => (
    <td colSpan={colSpan} {...props}>{children}</td>
  ),
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, 'aria-label': ariaLabel, ...props }: any) => (
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onCheckedChange(e.target.checked)}
      aria-label={ariaLabel}
      data-testid="row-checkbox"
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: any) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children, asChild }: any) => <div>{children}</div>,
  DropdownMenuContent: ({ children }: any) => <div data-testid="dropdown-content">{children}</div>,
  DropdownMenuLabel: ({ children }: any) => <div>{children}</div>,
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuCheckboxItem: ({ children, checked, onCheckedChange }: any) => (
    <label>
      <input type="checkbox" checked={checked} onChange={(e) => onCheckedChange(e.target.checked)} />
      {children}
    </label>
  ),
}));

vi.mock('./DataTablePagination', () => ({
  DataTablePagination: () => <div data-testid="pagination">Pagination</div>,
}));

vi.mock('@/components/table/DataTablePagination', () => ({
  DataTablePagination: () => <div data-testid="pagination">Pagination</div>,
}));

import { DataTable } from '@/components/table/DataTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

type Person = { id: string; name: string; age: number; status: string };

const mockData: Person[] = [
  { id: '1', name: 'Alice', age: 25, status: 'active' },
  { id: '2', name: 'Bob', age: 30, status: 'inactive' },
  { id: '3', name: 'Charlie', age: 22, status: 'active' },
];

const mockColumns: ColumnDef<Person, unknown>[] = [
  {
    accessorKey: 'name',
    header: 'Name',
    cell: ({ row }) => row.original.name,
  },
  {
    accessorKey: 'age',
    header: 'Age',
    cell: ({ row }) => String(row.original.age),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => row.original.status,
  },
];

describe('DataTable', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('renders a table element', () => {
    wrap(<DataTable columns={mockColumns} data={mockData} />);
    expect(screen.getByTestId('data-table')).toBeTruthy();
  });

  it('renders table headers', () => {
    wrap(<DataTable columns={mockColumns} data={mockData} />);
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('Age')).toBeTruthy();
    expect(screen.getByText('Status')).toBeTruthy();
  });

  it('renders data rows', () => {
    wrap(<DataTable columns={mockColumns} data={mockData} />);
    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('Bob')).toBeTruthy();
    expect(screen.getByText('Charlie')).toBeTruthy();
  });

  it('renders search input when searchable=true', () => {
    wrap(<DataTable columns={mockColumns} data={mockData} searchable={true} />);
    expect(screen.getByTestId('search-input')).toBeTruthy();
  });

  it('does not render search input when searchable=false', () => {
    wrap(<DataTable columns={mockColumns} data={mockData} searchable={false} />);
    expect(screen.queryByTestId('search-input')).toBeNull();
  });

  it('uses custom search placeholder', () => {
    wrap(<DataTable columns={mockColumns} data={mockData} searchPlaceholder="Find students..." />);
    const input = screen.getByTestId('search-input') as HTMLInputElement;
    expect(input.placeholder).toBe('Find students...');
  });

  it('filters rows when search text entered', () => {
    wrap(<DataTable columns={mockColumns} data={mockData} />);
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'Alice' } });
    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.queryByText('Bob')).toBeNull();
  });

  it('shows No results when no data matches filter', () => {
    wrap(<DataTable columns={mockColumns} data={mockData} />);
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'xyz_not_found' } });
    expect(screen.getByText('No results.')).toBeTruthy();
  });

  it('renders empty state when data is empty', () => {
    wrap(<DataTable columns={mockColumns} data={[]} />);
    expect(screen.getByText('No results.')).toBeTruthy();
  });

  it('renders pagination component', () => {
    wrap(<DataTable columns={mockColumns} data={mockData} />);
    expect(screen.getByTestId('pagination')).toBeTruthy();
  });

  it('renders Density button', () => {
    wrap(<DataTable columns={mockColumns} data={mockData} />);
    expect(screen.getByLabelText('Change table density')).toBeTruthy();
  });

  it('renders Columns button', () => {
    wrap(<DataTable columns={mockColumns} data={mockData} />);
    expect(screen.getByText('Columns')).toBeTruthy();
  });

  it('uses aria-label from caption prop', () => {
    wrap(<DataTable columns={mockColumns} data={mockData} caption="Students table" />);
    const table = screen.getByTestId('data-table');
    expect(table.getAttribute('aria-label')).toBe('Students table');
  });

  it('renders selection checkboxes when bulkActions provided', () => {
    wrap(
      <DataTable
        columns={mockColumns}
        data={mockData}
        bulkActions={<button>Delete Selected</button>}
      />
    );
    // Should have a select-all checkbox plus row checkboxes
    const checkboxes = screen.getAllByTestId('row-checkbox');
    expect(checkboxes.length).toBeGreaterThan(0);
  });

  it('shows selected count when rows are selected', () => {
    const onRowSelectionChange = vi.fn();
    wrap(
      <DataTable
        columns={mockColumns}
        data={mockData}
        bulkActions={<button>Delete</button>}
        onRowSelectionChange={onRowSelectionChange}
      />
    );
    const checkboxes = screen.getAllByTestId('row-checkbox');
    // Click the first row checkbox (index 1 if select-all is index 0)
    fireEvent.click(checkboxes[1]);
    expect(screen.getByText(/selected/)).toBeTruthy();
  });
});
