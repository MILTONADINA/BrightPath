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
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ placeholder, value, onChange, ...props }: any) => (
    <input
      data-testid="library-search-input"
      placeholder={placeholder}
      value={value ?? ''}
      onChange={onChange}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value} onClick={() => onValueChange?.('test')}>
      {children}
    </div>
  ),
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span data-testid="select-value">{placeholder}</span>,
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-testid={`select-item-${value}`} data-value={value}>{children}</div>,
}));

vi.mock('@mui/icons-material', () => ({
  Search: (props: any) => <svg data-testid="search-icon" {...props} />,
}));

import { LibraryFilters } from '@/components/student/library/LibraryFilters';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('LibraryFilters', () => {
  it('renders the card wrapper', () => {
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={vi.fn()}
      />
    );
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders search input', () => {
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={vi.fn()}
      />
    );
    expect(screen.getByTestId('library-search-input')).toBeTruthy();
  });

  it('renders default placeholder text', () => {
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={vi.fn()}
      />
    );
    expect(screen.getByPlaceholderText('Search...')).toBeTruthy();
  });

  it('renders custom placeholder text', () => {
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={vi.fn()}
        searchPlaceholder="Search books..."
      />
    );
    expect(screen.getByPlaceholderText('Search books...')).toBeTruthy();
  });

  it('displays current searchQuery value', () => {
    wrap(
      <LibraryFilters
        searchQuery="physics"
        setSearchQuery={vi.fn()}
      />
    );
    const input = screen.getByTestId('library-search-input') as HTMLInputElement;
    expect(input.value).toBe('physics');
  });

  it('calls setSearchQuery when input changes', () => {
    const setSearchQuery = vi.fn();
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={setSearchQuery}
      />
    );
    fireEvent.change(screen.getByTestId('library-search-input'), { target: { value: 'maths' } });
    expect(setSearchQuery).toHaveBeenCalledWith('maths');
  });

  it('renders search icon', () => {
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={vi.fn()}
      />
    );
    expect(screen.getByTestId('search-icon')).toBeTruthy();
  });

  it('does not render category filter when categoryFilter is undefined', () => {
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={vi.fn()}
      />
    );
    expect(screen.queryByTestId('select')).toBeNull();
  });

  it('renders category filter when categoryFilter prop provided', () => {
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={vi.fn()}
        categoryFilter="all"
        setCategoryFilter={vi.fn()}
        categories={['Mathematics', 'Science']}
      />
    );
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('renders category options', () => {
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={vi.fn()}
        categoryFilter="all"
        setCategoryFilter={vi.fn()}
        categories={['Mathematics', 'Science']}
      />
    );
    expect(screen.getByText('Mathematics')).toBeTruthy();
    expect(screen.getByText('Science')).toBeTruthy();
  });

  it('renders All Categories option', () => {
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={vi.fn()}
        categoryFilter="all"
        setCategoryFilter={vi.fn()}
        categories={[]}
      />
    );
    expect(screen.getByText('All Categories')).toBeTruthy();
  });

  it('does not render resource type filter by default', () => {
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={vi.fn()}
      />
    );
    expect(screen.queryByText('All Types')).toBeNull();
  });

  it('renders resource type filter when showResourceTypeFilter is true', () => {
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={vi.fn()}
        showResourceTypeFilter={true}
        resourceTypeFilter="all"
        setResourceTypeFilter={vi.fn()}
      />
    );
    expect(screen.getByText('All Types')).toBeTruthy();
  });

  it('renders PDF Documents option in resource type filter', () => {
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={vi.fn()}
        showResourceTypeFilter={true}
        resourceTypeFilter="all"
        setResourceTypeFilter={vi.fn()}
      />
    );
    expect(screen.getByText('PDF Documents')).toBeTruthy();
  });

  it('renders Videos option in resource type filter', () => {
    wrap(
      <LibraryFilters
        searchQuery=""
        setSearchQuery={vi.fn()}
        showResourceTypeFilter={true}
        resourceTypeFilter="all"
        setResourceTypeFilter={vi.fn()}
      />
    );
    expect(screen.getByText('Videos')).toBeTruthy();
  });
});
