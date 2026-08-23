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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table {...props}>{children}</table>,
  TableHeader: ({ children, ...props }: any) => <thead {...props}>{children}</thead>,
  TableBody: ({ children, ...props }: any) => <tbody {...props}>{children}</tbody>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableCell: ({ children, colSpan, ...props }: any) => <td colSpan={colSpan} {...props}>{children}</td>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, 'aria-label': ariaLabel, ...props }: any) => (
    <input
      data-testid="search-input"
      id={id}
      value={value ?? ''}
      onChange={onChange}
      placeholder={placeholder}
      aria-label={ariaLabel}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, size, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

import { DataTable } from '@/components/shared/DataTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

type Row = { id: string; name: string; email: string };

const columns = [
  { key: 'name' as keyof Row, header: 'Name' },
  { key: 'email' as keyof Row, header: 'Email' },
];

const data: Row[] = [
  { id: '1', name: 'Alice Mwangi', email: 'alice@example.com' },
  { id: '2', name: 'Bob Odhiambo', email: 'bob@example.com' },
  { id: '3', name: 'Carol Otieno', email: 'carol@example.com' },
];

describe('DataTable', () => {
  it('renders the table', () => {
    wrap(<DataTable data={data} columns={columns} />);
    expect(screen.getByRole('table')).toBeTruthy();
  });

  it('renders column headers', () => {
    wrap(<DataTable data={data} columns={columns} />);
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('Email')).toBeTruthy();
  });

  it('renders row data', () => {
    wrap(<DataTable data={data} columns={columns} />);
    expect(screen.getByText('Alice Mwangi')).toBeTruthy();
    expect(screen.getByText('bob@example.com')).toBeTruthy();
  });

  it('does not advertise inert rows as buttons', () => {
    wrap(<DataTable data={data} columns={columns} />);
    expect(screen.getByText('Alice Mwangi').closest('tr')?.getAttribute('role')).toBeNull();
  });

  it('makes an actionable row mouse- and keyboard-operable', () => {
    const onRowClick = vi.fn();
    wrap(<DataTable data={data} columns={columns} onRowClick={onRowClick} />);
    const row = screen.getByText('Alice Mwangi').closest('tr')!;
    expect(row.getAttribute('role')).toBe('button');
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(onRowClick).toHaveBeenCalledWith(data[0]);
  });

  it('shows No data available when data is empty', () => {
    wrap(<DataTable data={[]} columns={columns} />);
    expect(screen.getByText('No data available')).toBeTruthy();
  });

  it('does not render search input by default', () => {
    wrap(<DataTable data={data} columns={columns} />);
    expect(screen.queryByTestId('search-input')).toBeNull();
  });

  it('renders search input when searchable is true', () => {
    wrap(<DataTable data={data} columns={columns} searchable searchFields={['name']} />);
    expect(screen.getByTestId('search-input')).toBeTruthy();
  });

  it('filters results when searching', () => {
    wrap(<DataTable data={data} columns={columns} searchable searchFields={['name']} />);
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'Alice' } });
    expect(screen.getByText('Alice Mwangi')).toBeTruthy();
    expect(screen.queryByText('Bob Odhiambo')).toBeNull();
  });

  it('shows no data message when search matches nothing', () => {
    wrap(<DataTable data={data} columns={columns} searchable searchFields={['name']} />);
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'xyz-nonexistent' } });
    expect(screen.getByText('No data available')).toBeTruthy();
  });

  it('does not show pagination when data fits on one page', () => {
    wrap(<DataTable data={data} columns={columns} pageSize={10} />);
    expect(screen.queryByText('Previous')).toBeNull();
  });

  it('shows pagination when data exceeds page size', () => {
    const manyRows = Array.from({ length: 12 }, (_, i) => ({ id: `${i}`, name: `User ${i}`, email: `u${i}@x.com` }));
    wrap(<DataTable data={manyRows} columns={columns} pageSize={5} />);
    expect(screen.getByText('Previous')).toBeTruthy();
    expect(screen.getByText('Next')).toBeTruthy();
  });

  it('Previous button is disabled on first page', () => {
    const manyRows = Array.from({ length: 12 }, (_, i) => ({ id: `${i}`, name: `User ${i}`, email: `u${i}@x.com` }));
    wrap(<DataTable data={manyRows} columns={columns} pageSize={5} />);
    const prev = screen.getByText('Previous').closest('button')!;
    expect(prev.disabled).toBe(true);
  });

  it('navigates to next page', () => {
    const manyRows = Array.from({ length: 12 }, (_, i) => ({ id: `${i}`, name: `User ${i}`, email: `u${i}@x.com` }));
    wrap(<DataTable data={manyRows} columns={columns} pageSize={5} />);
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByText(/Showing 6 to 10/)).toBeTruthy();
  });

  it('uses custom render function', () => {
    const customColumns = [{ key: 'name' as keyof Row, header: 'Name', render: (row: Row) => <strong>{row.name.toUpperCase()}</strong> }];
    wrap(<DataTable data={data} columns={customColumns} />);
    expect(screen.getByText('ALICE MWANGI')).toBeTruthy();
  });

  it('resets to page 1 when search changes', () => {
    const manyRows = Array.from({ length: 12 }, (_, i) => ({ id: `${i}`, name: `Name ${i}`, email: `u${i}@x.com` }));
    wrap(<DataTable data={manyRows} columns={columns} searchable searchFields={['name']} pageSize={5} />);
    // Navigate to page 2
    fireEvent.click(screen.getByText('Next'));
    // Search for a term that only matches 1 result (which fits on page 1)
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'Name 0' } });
    // After reset to page 1 with single result, showing text disappears (< pageSize results = no pagination)
    expect(screen.queryByText('Previous')).toBeNull();
  });
});
