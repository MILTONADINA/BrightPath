import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, ...props }: any) => (
    <input value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

import { CatalogTab } from '@/pages/support/librarian/CatalogTab';
import type { LibraryBook } from '@/hooks/queries/useLibrary';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const bookRow = (overrides: Pick<LibraryBook, 'id' | 'title' | 'author' | 'isbn' | 'copies_available' | 'copies_total'>): LibraryBook => ({
  tenant_id: 't1',
  organization_id: 'org-1',
  category: 'fiction',
  language: 'en',
  condition: 'good',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...overrides,
});

const sampleBooks: LibraryBook[] = [
  bookRow({
    id: 'b1',
    title: 'Things Fall Apart',
    author: 'Chinua Achebe',
    isbn: '978-0-385-47454-2',
    copies_available: 3,
    copies_total: 5,
  }),
  bookRow({
    id: 'b2',
    title: 'Weep Not, Child',
    author: 'Ngugi wa Thiong\'o',
    isbn: '978-0-14-118634-2',
    copies_available: 0,
    copies_total: 2,
  }),
];

describe('CatalogTab', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <CatalogTab catalog={[]} catalogLoading={false} searchTerm="" onSearchTermChange={vi.fn()} onIssueBook={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders loading state', () => {
    const { getByText } = wrap(
      <CatalogTab catalog={undefined} catalogLoading={true} searchTerm="" onSearchTermChange={vi.fn()} onIssueBook={vi.fn()} />
    );
    expect(getByText('Loading catalog...')).toBeTruthy();
  });

  it('renders empty state when no books', () => {
    const { getByText } = wrap(
      <CatalogTab catalog={[]} catalogLoading={false} searchTerm="" onSearchTermChange={vi.fn()} onIssueBook={vi.fn()} />
    );
    expect(getByText('No books in catalog')).toBeTruthy();
  });

  it('renders book titles', () => {
    const { getByText } = wrap(
      <CatalogTab catalog={sampleBooks} catalogLoading={false} searchTerm="" onSearchTermChange={vi.fn()} onIssueBook={vi.fn()} />
    );
    expect(getByText('Things Fall Apart')).toBeTruthy();
    expect(getByText('Weep Not, Child')).toBeTruthy();
  });

  it('renders book authors', () => {
    const { getByText } = wrap(
      <CatalogTab catalog={sampleBooks} catalogLoading={false} searchTerm="" onSearchTermChange={vi.fn()} onIssueBook={vi.fn()} />
    );
    expect(getByText(/Chinua Achebe/)).toBeTruthy();
  });

  it('renders Issue buttons', () => {
    const { getAllByText } = wrap(
      <CatalogTab catalog={sampleBooks} catalogLoading={false} searchTerm="" onSearchTermChange={vi.fn()} onIssueBook={vi.fn()} />
    );
    expect(getAllByText('Issue').length).toBe(2);
  });

  it('disables Issue button when no available copies', () => {
    const { getAllByText } = wrap(
      <CatalogTab catalog={sampleBooks} catalogLoading={false} searchTerm="" onSearchTermChange={vi.fn()} onIssueBook={vi.fn()} />
    );
    const buttons = getAllByText('Issue') as HTMLButtonElement[];
    const disabledBtn = buttons.find((b) => b.disabled);
    expect(disabledBtn).toBeTruthy();
  });

  it('renders search input', () => {
    const { getByPlaceholderText } = wrap(
      <CatalogTab catalog={sampleBooks} catalogLoading={false} searchTerm="achebe" onSearchTermChange={vi.fn()} onIssueBook={vi.fn()} />
    );
    expect(getByPlaceholderText(/Search/)).toBeTruthy();
  });

  it('shows no-match message when search returns nothing', () => {
    const { getByText } = wrap(
      <CatalogTab catalog={[]} catalogLoading={false} searchTerm="xyz" onSearchTermChange={vi.fn()} onIssueBook={vi.fn()} />
    );
    expect(getByText(/No books found matching/)).toBeTruthy();
  });
});
