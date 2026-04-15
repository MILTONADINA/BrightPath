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
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, onKeyDown, ...props }: any) => (
    <input
      data-testid="search-input"
      value={value ?? ''}
      onChange={onChange}
      placeholder={placeholder}
      onKeyDown={onKeyDown}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size, ...props }: any) => (
    <button onClick={onClick} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: () => null,
}));

vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({ children, open, onOpenChange }: any) => (
    <div data-testid="collapsible" data-open={open}>
      {React.Children.map(children, (child) =>
        React.isValidElement(child) ? React.cloneElement(child as any, { _onOpenChange: onOpenChange }) : child
      )}
    </div>
  ),
  CollapsibleTrigger: ({ children, asChild, _onOpenChange }: any) => {
    if (asChild && React.isValidElement(children)) {
      return React.cloneElement(children as any, {
        onClick: () => _onOpenChange?.((prev: boolean) => !prev),
      });
    }
    return <div data-testid="collapsible-trigger">{children}</div>;
  },
  CollapsibleContent: ({ children, ...props }: any) => <div data-testid="collapsible-content" {...props}>{children}</div>,
}));

import { AdvancedSearch } from '@/components/shared/AdvancedSearch';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('AdvancedSearch', () => {
  it('renders the card', () => {
    wrap(<AdvancedSearch onSearch={vi.fn()} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Advanced Search title', () => {
    wrap(<AdvancedSearch onSearch={vi.fn()} />);
    expect(screen.getByText('Advanced Search')).toBeTruthy();
  });

  it('shows card description', () => {
    wrap(<AdvancedSearch onSearch={vi.fn()} />);
    expect(screen.getByText(/Search across all records/)).toBeTruthy();
  });

  it('renders search input with default placeholder', () => {
    wrap(<AdvancedSearch onSearch={vi.fn()} />);
    const input = screen.getByTestId('search-input');
    expect(input.getAttribute('placeholder')).toBe('Search across all records...');
  });

  it('renders search input with custom placeholder', () => {
    wrap(<AdvancedSearch onSearch={vi.fn()} placeholder="Search students..." />);
    const input = screen.getByTestId('search-input');
    expect(input.getAttribute('placeholder')).toBe('Search students...');
  });

  it('shows Search button', () => {
    wrap(<AdvancedSearch onSearch={vi.fn()} />);
    expect(screen.getByText('Search')).toBeTruthy();
  });

  it('shows Filters button', () => {
    wrap(<AdvancedSearch onSearch={vi.fn()} />);
    expect(screen.getByText('Filters')).toBeTruthy();
  });

  it('calls onSearch when Search button clicked', () => {
    const onSearch = vi.fn();
    wrap(<AdvancedSearch onSearch={onSearch} />);
    fireEvent.click(screen.getByText('Search'));
    expect(onSearch).toHaveBeenCalledWith('', expect.objectContaining({ category: 'All', status: 'all', dateRange: 'all' }));
  });

  it('calls onSearch with typed query', () => {
    const onSearch = vi.fn();
    wrap(<AdvancedSearch onSearch={onSearch} />);
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'Alice' } });
    fireEvent.click(screen.getByText('Search'));
    expect(onSearch).toHaveBeenCalledWith('Alice', expect.any(Object));
  });

  it('calls onSearch on Enter key', () => {
    const onSearch = vi.fn();
    wrap(<AdvancedSearch onSearch={onSearch} />);
    fireEvent.keyDown(screen.getByTestId('search-input'), { key: 'Enter' });
    expect(onSearch).toHaveBeenCalled();
  });

  it('does not call onSearch on other key', () => {
    const onSearch = vi.fn();
    wrap(<AdvancedSearch onSearch={onSearch} />);
    fireEvent.keyDown(screen.getByTestId('search-input'), { key: 'a' });
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('renders default categories in collapsible content', () => {
    wrap(<AdvancedSearch onSearch={vi.fn()} />);
    expect(screen.getByText('All')).toBeTruthy();
    expect(screen.getByText('Students')).toBeTruthy();
  });

  it('renders custom categories', () => {
    wrap(<AdvancedSearch onSearch={vi.fn()} categories={['Teachers', 'Parents']} />);
    expect(screen.getByText('Teachers')).toBeTruthy();
    expect(screen.getByText('Parents')).toBeTruthy();
  });

  it('shows status filter options', () => {
    wrap(<AdvancedSearch onSearch={vi.fn()} />);
    expect(screen.getByText('All Status')).toBeTruthy();
    expect(screen.getByText('Active')).toBeTruthy();
  });

  it('shows date range filter options', () => {
    wrap(<AdvancedSearch onSearch={vi.fn()} />);
    expect(screen.getByText('All Time')).toBeTruthy();
    expect(screen.getByText('This Week')).toBeTruthy();
  });

  it('does not show Clear All button initially (no active filters)', () => {
    wrap(<AdvancedSearch onSearch={vi.fn()} />);
    expect(screen.queryByText('Clear All')).toBeNull();
  });
});
