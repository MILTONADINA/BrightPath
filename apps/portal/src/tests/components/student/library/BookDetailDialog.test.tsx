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

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

vi.mock('@mui/icons-material', () => ({
  MenuBook: (props: any) => <svg data-testid="icon-menubook" {...props} />,
  Person: (props: any) => <svg data-testid="icon-person" {...props} />,
  CalendarToday: (props: any) => <svg data-testid="icon-calendar" {...props} />,
  Description: (props: any) => <svg data-testid="icon-description" {...props} />,
  Place: (props: any) => <svg data-testid="icon-place" {...props} />,
  CheckCircle: (props: any) => <svg data-testid="icon-check-circle" {...props} />,
}));

import { BookDetailDialog } from '@/components/student/library/BookDetailDialog';
import type { BookWithDetails } from '@/components/student/library/types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockBook: BookWithDetails = {
  id: 'book-1',
  tenant_id: 'tenant-1',
  school_id: 'school-1',
  title: 'Advanced Physics',
  author: 'Dr. Sarah Kimani',
  category: 'Physics',
  description: 'A comprehensive physics textbook',
  publisher: 'EduPress',
  publication_year: 2022,
  isbn: '978-0-12-345678-9',
  location: 'Shelf A3',
  total_copies: 10,
  available_copies: 4,
  is_available: true,
  is_digital: false,
};

describe('BookDetailDialog', () => {
  it('renders nothing when book is null', () => {
    const { container } = wrap(
      <BookDetailDialog open={true} onOpenChange={vi.fn()} book={null} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders nothing when open is false', () => {
    const { container } = wrap(
      <BookDetailDialog open={false} onOpenChange={vi.fn()} book={mockBook} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open and book provided', () => {
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={mockBook} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('renders book title in dialog title', () => {
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={mockBook} />);
    expect(screen.getByText('Advanced Physics')).toBeTruthy();
  });

  it('renders author in description', () => {
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={mockBook} />);
    expect(screen.getByText('Dr. Sarah Kimani')).toBeTruthy();
  });

  it('renders book description when present', () => {
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={mockBook} />);
    expect(screen.getByText('A comprehensive physics textbook')).toBeTruthy();
  });

  it('renders publisher when present', () => {
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={mockBook} />);
    expect(screen.getByText('EduPress')).toBeTruthy();
  });

  it('renders publication year when present', () => {
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={mockBook} />);
    expect(screen.getByText('2022')).toBeTruthy();
  });

  it('renders ISBN when present', () => {
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={mockBook} />);
    expect(screen.getByText('978-0-12-345678-9')).toBeTruthy();
  });

  it('renders location when present', () => {
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={mockBook} />);
    expect(screen.getByText('Shelf A3')).toBeTruthy();
  });

  it('renders category badge when present', () => {
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={mockBook} />);
    expect(screen.getByText('Physics')).toBeTruthy();
  });

  it('renders visit library message', () => {
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={mockBook} />);
    expect(screen.getByText('Visit the library to borrow this book')).toBeTruthy();
  });

  it('renders availability badge with copy counts when available', () => {
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={mockBook} />);
    expect(screen.getByText('4 of 10 available')).toBeTruthy();
  });

  it('renders All copies borrowed badge when unavailable', () => {
    const unavailBook = { ...mockBook, is_available: false };
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={unavailBook} />);
    expect(screen.getByText('All copies borrowed')).toBeTruthy();
  });

  it('renders placeholder icon when no cover_url', () => {
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={mockBook} />);
    expect(screen.getByTestId('icon-menubook')).toBeTruthy();
  });

  it('renders img tag when cover_url provided', () => {
    const bookWithCover = { ...mockBook, cover_url: 'https://example.com/img.jpg' };
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={bookWithCover} />);
    expect(screen.getByAltText('Advanced Physics')).toBeTruthy();
  });

  it('renders authors joined by comma when author is undefined', () => {
    const bookWithAuthors = { ...mockBook, author: undefined, authors: ['Alice', 'Bob'] };
    wrap(<BookDetailDialog open={true} onOpenChange={vi.fn()} book={bookWithAuthors} />);
    expect(screen.getByText('Alice, Bob')).toBeTruthy();
  });
});
