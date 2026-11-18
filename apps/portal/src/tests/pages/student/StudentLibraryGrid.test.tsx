import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, onClick, ...props }: any) => <div data-testid="card" onClick={onClick} {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
  CardFooter: ({ children, ...props }: any) => <div data-testid="card-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/pages/student/hooks/useStudentLibrary', () => ({}));

import { PhysicalBookGrid, DigitalResourceGrid } from '@/pages/student/StudentLibraryGrid';
import type { BookWithDetails } from '@/pages/student/hooks/useStudentLibrary';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleBooks: BookWithDetails[] = [
  { id: 'b1', tenant_id: 't1', school_id: 'sch1', is_digital: false, title: 'Algebra Basics', author: 'Jane Doe', category: 'Mathematics', is_available: true, resource_type: null },
  { id: 'b2', tenant_id: 't1', school_id: 'sch1', is_digital: false, title: 'Chemistry 101', author: 'John Smith', category: 'Science', is_available: false, resource_type: null },
];

const sampleResources: BookWithDetails[] = [
  { id: 'r1', tenant_id: 't1', school_id: 'sch1', is_digital: true, title: 'Physics PDF', author: 'Dr. Brown', resource_type: 'pdf', is_available: true, category: 'Science' },
  { id: 'r2', tenant_id: 't1', school_id: 'sch1', is_digital: true, title: 'Biology Video', author: 'Prof. Green', resource_type: 'video', is_available: true, category: 'Science' },
];

describe('PhysicalBookGrid', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <PhysicalBookGrid books={sampleBooks} searchQuery="" categoryFilter="all" onBookClick={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('displays book count', () => {
    const { getByText } = wrap(
      <PhysicalBookGrid books={sampleBooks} searchQuery="" categoryFilter="all" onBookClick={vi.fn()} />
    );
    expect(getByText(/2 books found/)).toBeTruthy();
  });

  it('renders book titles', () => {
    const { getByText } = wrap(
      <PhysicalBookGrid books={sampleBooks} searchQuery="" categoryFilter="all" onBookClick={vi.fn()} />
    );
    expect(getByText('Algebra Basics')).toBeTruthy();
    expect(getByText('Chemistry 101')).toBeTruthy();
  });

  it('calls onBookClick when a book is clicked', () => {
    const onBookClick = vi.fn();
    const { getAllByTestId } = wrap(
      <PhysicalBookGrid books={sampleBooks} searchQuery="" categoryFilter="all" onBookClick={onBookClick} />
    );
    getAllByTestId('card')[0].click();
    expect(onBookClick).toHaveBeenCalledWith(sampleBooks[0]);
  });

  it('renders empty state when no books', () => {
    const { getByText } = wrap(
      <PhysicalBookGrid books={[]} searchQuery="" categoryFilter="all" onBookClick={vi.fn()} />
    );
    expect(getByText('No books available')).toBeTruthy();
  });

  it('renders no-match state when search yields nothing', () => {
    const { getByText } = wrap(
      <PhysicalBookGrid books={[]} searchQuery="xyz" categoryFilter="all" onBookClick={vi.fn()} />
    );
    expect(getByText("No books match your search")).toBeTruthy();
  });

  it('shows 1 book singular label', () => {
    const { getByText } = wrap(
      <PhysicalBookGrid books={[sampleBooks[0]]} searchQuery="" categoryFilter="all" onBookClick={vi.fn()} />
    );
    expect(getByText('1 book found')).toBeTruthy();
  });
});

describe('DigitalResourceGrid', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <DigitalResourceGrid resources={sampleResources} onOpenResource={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders resource titles', () => {
    const { getByText } = wrap(
      <DigitalResourceGrid resources={sampleResources} onOpenResource={vi.fn()} />
    );
    expect(getByText('Physics PDF')).toBeTruthy();
    expect(getByText('Biology Video')).toBeTruthy();
  });

  it('renders empty state when no resources', () => {
    const { getByText } = wrap(
      <DigitalResourceGrid resources={[]} onOpenResource={vi.fn()} />
    );
    expect(getByText('No digital resources available')).toBeTruthy();
  });

  it('calls onOpenResource when Open button clicked', () => {
    const onOpenResource = vi.fn();
    const { getAllByText } = wrap(
      <DigitalResourceGrid resources={sampleResources} onOpenResource={onOpenResource} />
    );
    getAllByText('Open')[0].click();
    expect(onOpenResource).toHaveBeenCalledWith(sampleResources[0]);
  });
});
