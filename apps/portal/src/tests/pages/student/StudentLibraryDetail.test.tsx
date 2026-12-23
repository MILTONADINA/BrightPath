import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import { BookDetailDialog, ResourceViewerDialog } from '@/pages/student/StudentLibraryDetail';
import type { BookWithDetails } from '@/pages/student/hooks/useStudentLibrary';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleBook: BookWithDetails = {
  id: 'b1',
  tenant_id: 't1',
  title: 'Things Fall Apart',
  authors: ['Chinua Achebe', 'Second Author'],
  publisher: 'Heinemann',
  isbn: '9780385474542',
  available_copies: 2,
  total_copies: 5,
  is_available: true,
  is_digital: false,
};

describe('BookDetailDialog', () => {
  it('shows the open book\'s title, authors, availability and catalogue details', () => {
    wrap(<BookDetailDialog open onOpenChange={vi.fn()} book={sampleBook} />);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Things Fall Apart')).toBeInTheDocument();
    expect(within(dialog).getByText('Chinua Achebe, Second Author')).toBeInTheDocument();
    expect(within(dialog).getByText('2 of 5 available')).toBeInTheDocument();
    expect(within(dialog).getByText('Heinemann')).toBeInTheDocument();
    expect(within(dialog).getByText('9780385474542')).toBeInTheDocument();
  });

  it('renders no dialog for a closed book or resource viewer', () => {
    wrap(
      <>
        <BookDetailDialog open={false} onOpenChange={vi.fn()} book={sampleBook} />
        <ResourceViewerDialog open={false} onOpenChange={vi.fn()} resource={sampleBook} />
      </>
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Things Fall Apart')).not.toBeInTheDocument();
  });

  it('renders a playable HTML video element for a video resource', () => {
    const resource = { title: 'Lesson 1', resource_type: 'video', resource_url: 'https://cdn.example/lesson1.mp4' } as any;
    const { baseElement } = wrap(<ResourceViewerDialog open onOpenChange={vi.fn()} resource={resource} />);
    const video = baseElement.querySelector('video');
    expect(video).not.toBeNull();
    expect(video).toHaveAttribute('src', 'https://cdn.example/lesson1.mp4');
    expect(video).toHaveAttribute('controls');
  });
});
