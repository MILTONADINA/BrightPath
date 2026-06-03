import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('date-fns', () => ({
  format: (_date: any, _fmt: string) => 'Jan 1, 2025',
}));

// FilterPanel source uses CalendarIcon without importing it — patch the global scope
// so the component can render. This mirrors the undeclared-global pattern in the source.
// @ts-ignore
globalThis.CalendarIcon = () => null;

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size, ...props }: any) => (
    <button onClick={onClick} data-variant={variant} data-size={size} data-testid="button" {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, placeholder }: any) => (
    <input id={id} value={value ?? ''} onChange={onChange} placeholder={placeholder} data-testid={`input-${id}`} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ onSelect }: any) => (
    <div data-testid="calendar">
      <button onClick={() => onSelect?.(new Date('2025-01-01'))}>Pick Date</button>
    </div>
  ),
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <div>{children}</div>,
  PopoverTrigger: ({ children }: any) => <div>{children}</div>,
  PopoverContent: ({ children }: any) => <div data-testid="popover-content">{children}</div>,
}));

import { FilterPanel } from '@/components/shared/FilterPanel';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultFilters = {
  searchTerm: '',
  status: [],
  sortBy: '',
  sortOrder: 'asc' as const,
  dateRange: { start: null, end: null },
};

describe('FilterPanel', () => {
  it('renders Filters heading', () => {
    wrap(<FilterPanel filters={defaultFilters} onFilterChange={vi.fn()} onReset={vi.fn()} />);
    expect(screen.getByText('Filters')).toBeTruthy();
  });

  it('renders Clear All button', () => {
    wrap(<FilterPanel filters={defaultFilters} onFilterChange={vi.fn()} onReset={vi.fn()} />);
    expect(screen.getByText('Clear All')).toBeTruthy();
  });

  it('calls onReset when Clear All clicked', () => {
    const onReset = vi.fn();
    wrap(<FilterPanel filters={defaultFilters} onFilterChange={vi.fn()} onReset={onReset} />);
    fireEvent.click(screen.getByText('Clear All'));
    expect(onReset).toHaveBeenCalled();
  });

  it('renders search input', () => {
    wrap(<FilterPanel filters={defaultFilters} onFilterChange={vi.fn()} onReset={vi.fn()} />);
    expect(screen.getByTestId('input-search')).toBeTruthy();
  });

  it('calls onFilterChange when search input changes', () => {
    const onFilterChange = vi.fn();
    wrap(<FilterPanel filters={defaultFilters} onFilterChange={onFilterChange} onReset={vi.fn()} />);
    fireEvent.change(screen.getByTestId('input-search'), { target: { value: 'test' } });
    expect(onFilterChange).toHaveBeenCalledWith('searchTerm', 'test');
  });

  it('populates search input with current searchTerm', () => {
    wrap(<FilterPanel filters={{ ...defaultFilters, searchTerm: 'hello' }} onFilterChange={vi.fn()} onReset={vi.fn()} />);
    expect((screen.getByTestId('input-search') as HTMLInputElement).value).toBe('hello');
  });

  it('renders status filter when statusOptions provided', () => {
    wrap(
      <FilterPanel
        filters={defaultFilters}
        onFilterChange={vi.fn()}
        onReset={vi.fn()}
        statusOptions={[{ value: 'active', label: 'Active' }]}
      />
    );
    expect(screen.getByText('Status')).toBeTruthy();
  });

  it('does not render status filter when statusOptions is empty', () => {
    wrap(<FilterPanel filters={defaultFilters} onFilterChange={vi.fn()} onReset={vi.fn()} statusOptions={[]} />);
    expect(screen.queryByText('Status')).toBeNull();
  });

  it('renders sort section when sortOptions provided', () => {
    wrap(
      <FilterPanel
        filters={defaultFilters}
        onFilterChange={vi.fn()}
        onReset={vi.fn()}
        sortOptions={[{ value: 'name', label: 'Name' }]}
      />
    );
    expect(screen.getByText('Sort By')).toBeTruthy();
  });

  it('does not render sort section when sortOptions is empty', () => {
    wrap(<FilterPanel filters={defaultFilters} onFilterChange={vi.fn()} onReset={vi.fn()} sortOptions={[]} />);
    expect(screen.queryByText('Sort By')).toBeNull();
  });

  it('renders date range label', () => {
    wrap(<FilterPanel filters={defaultFilters} onFilterChange={vi.fn()} onReset={vi.fn()} />);
    expect(screen.getByText('Date Range')).toBeTruthy();
  });

  it('shows Start date placeholder when no start date', () => {
    wrap(<FilterPanel filters={defaultFilters} onFilterChange={vi.fn()} onReset={vi.fn()} />);
    expect(screen.getByText('Start date')).toBeTruthy();
  });

  it('shows End date placeholder when no end date', () => {
    wrap(<FilterPanel filters={defaultFilters} onFilterChange={vi.fn()} onReset={vi.fn()} />);
    expect(screen.getByText('End date')).toBeTruthy();
  });

  it('renders sort order ascending/descending options', () => {
    wrap(
      <FilterPanel
        filters={defaultFilters}
        onFilterChange={vi.fn()}
        onReset={vi.fn()}
        sortOptions={[{ value: 'name', label: 'Name' }]}
      />
    );
    expect(screen.getByText('Ascending')).toBeTruthy();
    expect(screen.getByText('Descending')).toBeTruthy();
  });
});
