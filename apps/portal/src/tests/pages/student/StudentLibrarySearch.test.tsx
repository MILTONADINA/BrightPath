import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, ...props }: any) => (
    <input value={value} onChange={onChange} placeholder={placeholder} data-testid="search-input" {...props} />
  )
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value }: any) => (
    <div data-testid="select" data-value={value}>{children}</div>
  ),
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-testid={`select-item-${value}`} data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

import { PhysicalBooksSearch, DigitalResourcesSearch } from '@/pages/student/StudentLibrarySearch';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PhysicalBooksSearch', () => {
  it('selects the "all" filter and lists All Categories first, then each supplied category', () => {
    const { getByTestId, getAllByTestId } = wrap(
      <PhysicalBooksSearch
        searchQuery=""
        onSearchChange={vi.fn()}
        categoryFilter="all"
        onCategoryChange={vi.fn()}
        categories={['Mathematics', 'Science']}
      />
    );
    expect(getByTestId('select')).toHaveAttribute('data-value', 'all');
    expect(getAllByTestId(/^select-item-/).map((i) => i.textContent)).toEqual(['All Categories', 'Mathematics', 'Science']);
  });

  it('renders search input with placeholder', () => {
    const { getByPlaceholderText } = wrap(
      <PhysicalBooksSearch
        searchQuery=""
        onSearchChange={vi.fn()}
        categoryFilter="all"
        onCategoryChange={vi.fn()}
        categories={['Mathematics']}
      />
    );
    expect(getByPlaceholderText(/Search by title/)).toBeTruthy();
  });

  it('calls onSearchChange when input changes', () => {
    const onSearchChange = vi.fn();
    const { getByTestId } = wrap(
      <PhysicalBooksSearch
        searchQuery=""
        onSearchChange={onSearchChange}
        categoryFilter="all"
        onCategoryChange={vi.fn()}
        categories={[]}
      />
    );
    fireEvent.change(getByTestId('search-input'), { target: { value: 'algebra' } });
    expect(onSearchChange).toHaveBeenCalledWith('algebra');
  });

  it('renders category options', () => {
    const { getByTestId } = wrap(
      <PhysicalBooksSearch
        searchQuery=""
        onSearchChange={vi.fn()}
        categoryFilter="all"
        onCategoryChange={vi.fn()}
        categories={['Mathematics', 'Science']}
      />
    );
    expect(getByTestId('select-item-Mathematics')).toBeTruthy();
    expect(getByTestId('select-item-Science')).toBeTruthy();
  });

  it('renders with current search value', () => {
    const { getByTestId } = wrap(
      <PhysicalBooksSearch
        searchQuery="algebra"
        onSearchChange={vi.fn()}
        categoryFilter="all"
        onCategoryChange={vi.fn()}
        categories={[]}
      />
    );
    expect((getByTestId('search-input') as HTMLInputElement).value).toBe('algebra');
  });
});

describe('DigitalResourcesSearch', () => {
  it('selects the "all" type filter and offers All Types, PDF Documents, E-Books and Videos', () => {
    const { getByTestId, getAllByTestId } = wrap(
      <DigitalResourcesSearch
        searchQuery=""
        onSearchChange={vi.fn()}
        resourceTypeFilter="all"
        onResourceTypeChange={vi.fn()}
      />
    );
    expect(getByTestId('select')).toHaveAttribute('data-value', 'all');
    expect(getAllByTestId(/^select-item-/).map((i) => i.textContent)).toEqual(['All Types', 'PDF Documents', 'E-Books', 'Videos']);
  });

  it('renders search input with placeholder', () => {
    const { getByPlaceholderText } = wrap(
      <DigitalResourcesSearch
        searchQuery=""
        onSearchChange={vi.fn()}
        resourceTypeFilter="all"
        onResourceTypeChange={vi.fn()}
      />
    );
    expect(getByPlaceholderText(/Search digital resources/)).toBeTruthy();
  });

  it('calls onSearchChange on input', () => {
    const onSearchChange = vi.fn();
    const { getByTestId } = wrap(
      <DigitalResourcesSearch
        searchQuery=""
        onSearchChange={onSearchChange}
        resourceTypeFilter="all"
        onResourceTypeChange={vi.fn()}
      />
    );
    fireEvent.change(getByTestId('search-input'), { target: { value: 'physics' } });
    expect(onSearchChange).toHaveBeenCalledWith('physics');
  });

  it('renders resource type options', () => {
    const { getByTestId } = wrap(
      <DigitalResourcesSearch
        searchQuery=""
        onSearchChange={vi.fn()}
        resourceTypeFilter="all"
        onResourceTypeChange={vi.fn()}
      />
    );
    expect(getByTestId('select-item-pdf')).toBeTruthy();
    expect(getByTestId('select-item-video')).toBeTruthy();
    expect(getByTestId('select-item-ebook')).toBeTruthy();
  });
});
