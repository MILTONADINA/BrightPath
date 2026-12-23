import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button data-testid="button" onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => (
    <div data-testid="select">
      <select data-testid="select-native" value={value} onChange={(e) => onValueChange?.(e.target.value)}>
        {children}
      </select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: () => null,
}));

import { InvoiceFilters } from '@/components/owner/billing/InvoiceFilters';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('InvoiceFilters', () => {
  it('starts with empty search/amounts and both selects on "all", without emitting a filter change', () => {
    const onFilterChange = vi.fn();
    const { getByPlaceholderText, getAllByTestId } = wrap(<InvoiceFilters onFilterChange={onFilterChange} />);
    expect(getByPlaceholderText('Invoice number, customer...')).toHaveValue('');
    expect(getAllByTestId('select-native').map((s) => (s as HTMLSelectElement).value)).toEqual(['all', 'all']);
    const amountInputs = getAllByTestId('input').filter((i) => i.getAttribute('type') === 'number');
    expect(amountInputs.map((i) => (i as HTMLInputElement).value)).toEqual(['', '']);
    expect(onFilterChange).not.toHaveBeenCalled();
  });

  it('shows Filters heading', () => {
    const { getByText } = wrap(<InvoiceFilters onFilterChange={vi.fn()} />);
    expect(getByText('Filters')).toBeTruthy();
  });

  it('shows Search label', () => {
    const { getByText } = wrap(<InvoiceFilters onFilterChange={vi.fn()} />);
    expect(getByText('Search')).toBeTruthy();
  });

  it('shows Status label', () => {
    const { getByText } = wrap(<InvoiceFilters onFilterChange={vi.fn()} />);
    expect(getByText('Status')).toBeTruthy();
  });

  it('shows Date Range label', () => {
    const { getByText } = wrap(<InvoiceFilters onFilterChange={vi.fn()} />);
    expect(getByText('Date Range')).toBeTruthy();
  });

  it('shows Min Amount label', () => {
    const { getByText } = wrap(<InvoiceFilters onFilterChange={vi.fn()} />);
    expect(getByText('Min Amount')).toBeTruthy();
  });

  it('shows Max Amount label', () => {
    const { getByText } = wrap(<InvoiceFilters onFilterChange={vi.fn()} />);
    expect(getByText('Max Amount')).toBeTruthy();
  });

  it('does not show Clear All button when no active filters', () => {
    const { queryByText } = wrap(<InvoiceFilters onFilterChange={vi.fn()} />);
    expect(queryByText('Clear All')).toBeNull();
  });

  it('calls onFilterChange when search input changes', () => {
    const onFilterChange = vi.fn();
    const { getByPlaceholderText } = wrap(<InvoiceFilters onFilterChange={onFilterChange} />);
    const searchInput = getByPlaceholderText('Invoice number, customer...');
    fireEvent.change(searchInput, { target: { value: 'INV-001' } });
    expect(onFilterChange).toHaveBeenCalled();
  });

  it('renders inputs for amount min and max', () => {
    const { getAllByTestId } = wrap(<InvoiceFilters onFilterChange={vi.fn()} />);
    const inputs = getAllByTestId('input');
    expect(inputs.length).toBeGreaterThanOrEqual(3);
  });
});
