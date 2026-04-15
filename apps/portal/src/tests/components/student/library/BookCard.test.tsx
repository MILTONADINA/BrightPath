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
  Card: ({ children, onClick, ...props }: any) => (
    <div data-testid="card" onClick={onClick} {...props}>{children}</div>
  ),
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

vi.mock('@mui/icons-material', () => ({
  MenuBook: (props: any) => <svg data-testid="menu-book-icon" {...props} />,
}));

import { BookCard } from '@/components/student/library/BookCard';
import type { BookWithDetails } from '@/components/student/library/types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const baseBook: BookWithDetails = {
  id: 'book-1',
  tenant_id: 'tenant-1',
  school_id: 'school-1',
  title: 'Introduction to Mathematics',
  author: 'John Doe',
  category: 'Mathematics',
  is_available: true,
  is_digital: false,
  total_copies: 5,
  available_copies: 3,
};

describe('BookCard', () => {
  it('renders the card', () => {
    wrap(<BookCard book={baseBook} onClick={vi.fn()} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders the book title', () => {
    wrap(<BookCard book={baseBook} onClick={vi.fn()} />);
    expect(screen.getByText('Introduction to Mathematics')).toBeTruthy();
  });

  it('renders the author name', () => {
    wrap(<BookCard book={baseBook} onClick={vi.fn()} />);
    expect(screen.getByText('John Doe')).toBeTruthy();
  });

  it('renders Available badge when book is available', () => {
    wrap(<BookCard book={baseBook} onClick={vi.fn()} />);
    expect(screen.getByText('Available')).toBeTruthy();
  });

  it('renders Unavailable badge when book is not available', () => {
    const unavailableBook = { ...baseBook, is_available: false };
    wrap(<BookCard book={unavailableBook} onClick={vi.fn()} />);
    expect(screen.getByText('Unavailable')).toBeTruthy();
  });

  it('renders category badge when category is present', () => {
    wrap(<BookCard book={baseBook} onClick={vi.fn()} />);
    expect(screen.getByText('Mathematics')).toBeTruthy();
  });

  it('calls onClick with book when card is clicked', () => {
    const onClick = vi.fn();
    wrap(<BookCard book={baseBook} onClick={onClick} />);
    fireEvent.click(screen.getByTestId('card'));
    expect(onClick).toHaveBeenCalledWith(baseBook);
  });

  it('renders authors joined by comma when author is missing', () => {
    const bookWithAuthors = { ...baseBook, author: undefined, authors: ['Alice', 'Bob'] };
    wrap(<BookCard book={bookWithAuthors} onClick={vi.fn()} />);
    expect(screen.getByText('Alice, Bob')).toBeTruthy();
  });

  it('renders Unknown Author when no author info', () => {
    const bookNoAuthor = { ...baseBook, author: undefined, authors: undefined };
    wrap(<BookCard book={bookNoAuthor} onClick={vi.fn()} />);
    expect(screen.getByText('Unknown Author')).toBeTruthy();
  });

  it('renders placeholder icon when no cover_url', () => {
    wrap(<BookCard book={baseBook} onClick={vi.fn()} />);
    expect(screen.getByTestId('menu-book-icon')).toBeTruthy();
  });

  it('renders img element when cover_url is provided', () => {
    const bookWithCover = { ...baseBook, cover_url: 'https://example.com/cover.jpg' };
    wrap(<BookCard book={bookWithCover} onClick={vi.fn()} />);
    const img = screen.getByAltText('Introduction to Mathematics');
    expect(img).toBeTruthy();
  });

  it('does not render category badge when category is absent', () => {
    const noCategoryBook = { ...baseBook, category: undefined };
    wrap(<BookCard book={noCategoryBook} onClick={vi.fn()} />);
    const badges = screen.getAllByTestId('badge');
    // Only the availability badge should render
    expect(badges.length).toBe(1);
  });

  it('uses default variant for available badge', () => {
    wrap(<BookCard book={baseBook} onClick={vi.fn()} />);
    const availBadge = screen.getByText('Available').closest('[data-testid="badge"]');
    expect(availBadge?.getAttribute('data-variant')).toBe('default');
  });

  it('uses secondary variant for unavailable badge', () => {
    const unavailableBook = { ...baseBook, is_available: false };
    wrap(<BookCard book={unavailableBook} onClick={vi.fn()} />);
    const unavailBadge = screen.getByText('Unavailable').closest('[data-testid="badge"]');
    expect(unavailBadge?.getAttribute('data-variant')).toBe('secondary');
  });
});
