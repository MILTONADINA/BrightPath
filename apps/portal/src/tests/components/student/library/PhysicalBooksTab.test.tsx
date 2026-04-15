import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
  CardFooter: ({ children, ...props }: any) => <div data-testid="card-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ placeholder, value, onChange, ...props }: any) => (
    <input
      data-testid="search-input"
      placeholder={placeholder}
      value={value ?? ''}
      onChange={onChange}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>{children}</div>
  ),
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

vi.mock('@mui/icons-material', () => ({
  MenuBook: (props: any) => <svg data-testid="menu-book-icon" {...props} />,
  Search: (props: any) => <svg data-testid="search-icon" {...props} />,
}));

import { PhysicalBooksTab } from '@/components/student/library/PhysicalBooksTab';
import type { BookWithDetails } from '@/components/student/library/types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockBooks: BookWithDetails[] = [
  {
    id: 'book-1',
    tenant_id: 't1',
    school_id: 's1',
    title: 'Advanced Algebra',
    author: 'Dr. Kamau',
    category: 'Mathematics',
    is_available: true,
    is_digital: false,
  },
  {
    id: 'book-2',
    tenant_id: 't1',
    school_id: 's1',
    title: 'Chemistry for Beginners',
    author: 'Prof. Njeri',
    category: 'Science',
    is_available: false,
    is_digital: false,
  },
];

const defaultProps = {
  books: mockBooks,
  searchQuery: '',
  setSearchQuery: vi.fn(),
  categoryFilter: 'all',
  setCategoryFilter: vi.fn(),
  categories: ['Mathematics', 'Science'],
  onBookClick: vi.fn(),
};

describe('PhysicalBooksTab', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<PhysicalBooksTab {...defaultProps} />);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders search input', () => {
    wrap(<PhysicalBooksTab {...defaultProps} />);
    expect(screen.getByTestId('search-input')).toBeTruthy();
  });

  it('renders search placeholder for physical books', () => {
    wrap(<PhysicalBooksTab {...defaultProps} />);
    expect(screen.getByPlaceholderText('Search by title, author, or ISBN...')).toBeTruthy();
  });

  it('renders book titles', () => {
    wrap(<PhysicalBooksTab {...defaultProps} />);
    expect(screen.getByText('Advanced Algebra')).toBeTruthy();
    expect(screen.getByText('Chemistry for Beginners')).toBeTruthy();
  });

  it('renders book authors', () => {
    wrap(<PhysicalBooksTab {...defaultProps} />);
    expect(screen.getByText('Dr. Kamau')).toBeTruthy();
    expect(screen.getByText('Prof. Njeri')).toBeTruthy();
  });

  it('renders books found count', () => {
    wrap(<PhysicalBooksTab {...defaultProps} />);
    expect(screen.getByText('2 books found')).toBeTruthy();
  });

  it('renders singular book found count', () => {
    wrap(<PhysicalBooksTab {...defaultProps} books={[mockBooks[0]]} />);
    expect(screen.getByText('1 book found')).toBeTruthy();
  });

  it('renders empty state when books array is empty', () => {
    wrap(<PhysicalBooksTab {...defaultProps} books={[]} />);
    expect(screen.getByText('No books available')).toBeTruthy();
  });

  it('renders empty state when search finds nothing', () => {
    wrap(
      <PhysicalBooksTab
        {...defaultProps}
        books={[]}
        searchQuery="xyznotfound"
      />
    );
    expect(screen.getByText('No books match your search')).toBeTruthy();
  });

  it('renders menu book icon in empty state', () => {
    wrap(<PhysicalBooksTab {...defaultProps} books={[]} />);
    expect(screen.getByTestId('menu-book-icon')).toBeTruthy();
  });

  it('renders 0 books found when no books', () => {
    wrap(<PhysicalBooksTab {...defaultProps} books={[]} />);
    expect(screen.getByText('0 books found')).toBeTruthy();
  });

  it('renders available badges', () => {
    wrap(<PhysicalBooksTab {...defaultProps} />);
    expect(screen.getByText('Available')).toBeTruthy();
  });

  it('renders unavailable badges', () => {
    wrap(<PhysicalBooksTab {...defaultProps} />);
    expect(screen.getByText('Unavailable')).toBeTruthy();
  });

  it('renders category filter select', () => {
    wrap(<PhysicalBooksTab {...defaultProps} />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('renders category options in filter', () => {
    wrap(<PhysicalBooksTab {...defaultProps} />);
    // categories appear both as book category badges and in the filter select
    expect(screen.getAllByText('Mathematics').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Science').length).toBeGreaterThan(0);
  });
});
