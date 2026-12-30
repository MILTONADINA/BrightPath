import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table data-testid="table" {...props}>{children}</table>,
  TableHeader: ({ children, ...props }: any) => <thead data-testid="table-header" {...props}>{children}</thead>,
  TableBody: ({ children, ...props }: any) => <tbody data-testid="table-body" {...props}>{children}</tbody>,
  TableRow: ({ children, ...props }: any) => <tr data-testid="table-row" {...props}>{children}</tr>,
  TableHead: ({ children, ...props }: any) => <th data-testid="table-head" {...props}>{children}</th>,
  TableCell: ({ children, ...props }: any) => <td data-testid="table-cell" {...props}>{children}</td>,
}));

// Mock useMediaQuery to return false (desktop) by default
vi.mock('@mui/material/useMediaQuery', () => ({ default: () => false }));

import { ResponsiveTable } from '@/components/common/ResponsiveTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const columns = [
  { key: 'name', label: 'Name' },
  { key: 'age', label: 'Age' },
];

const rows = [
  { name: 'Alice', age: 30 },
  { name: 'Bob', age: 25 },
];

describe('ResponsiveTable', () => {
  it('renders one body row per data row with cells in column order', () => {
    wrap(<ResponsiveTable columns={columns} rows={rows} />);
    const bodyRows = within(screen.getByTestId('table-body')).getAllByTestId('table-row');
    expect(bodyRows).toHaveLength(2);
    expect(within(bodyRows[0]).getAllByTestId('table-cell').map((c) => c.textContent)).toEqual(['Alice', '30']);
    expect(within(bodyRows[1]).getAllByTestId('table-cell').map((c) => c.textContent)).toEqual(['Bob', '25']);
  });

  it('shows an em dash for a missing field', () => {
    wrap(<ResponsiveTable columns={columns} rows={[{ name: 'Carol' }]} />);
    const cells = within(screen.getByTestId('table-body')).getAllByTestId('table-cell');
    expect(cells.map((c) => c.textContent)).toEqual(['Carol', '\u2014']);
  });

  it('renders column headers', () => {
    wrap(<ResponsiveTable columns={columns} rows={rows} />);
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('Age')).toBeTruthy();
  });

  it('renders row data', () => {
    wrap(<ResponsiveTable columns={columns} rows={rows} />);
    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('Bob')).toBeTruthy();
  });

  it('with no rows keeps the header and renders an empty body', () => {
    wrap(<ResponsiveTable columns={columns} rows={[]} />);
    expect(screen.getAllByTestId('table-head').map((h) => h.textContent)).toEqual(['Name', 'Age']);
    expect(screen.getByTestId('table-body')).toBeEmptyDOMElement();
  });

  it('uses custom render function', () => {
    const columnsWithRender = [
      { key: 'name', label: 'Name', render: (row: any) => <span>Custom: {row.name}</span> },
    ];
    wrap(<ResponsiveTable columns={columnsWithRender} rows={rows} />);
    expect(screen.getByText('Custom: Alice')).toBeTruthy();
  });

  it('calls getRowKey with each row and its index', () => {
    const getRowKey = vi.fn((row: { name: string }) => row.name);
    wrap(<ResponsiveTable columns={columns} rows={rows} getRowKey={getRowKey} />);
    expect(getRowKey).toHaveBeenCalledWith(rows[0], 0);
    expect(getRowKey).toHaveBeenCalledWith(rows[1], 1);
  });

  it('renders caption when provided', () => {
    wrap(<ResponsiveTable columns={columns} rows={rows} caption="Test Table Caption" />);
    expect(screen.getByText('Test Table Caption')).toBeTruthy();
  });
});
