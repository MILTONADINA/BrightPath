import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/types/database', () => ({}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children, ...props }: any) => <div data-testid="dropdown-menu" {...props}>{children}</div>,
  DropdownMenuContent: ({ children, ...props }: any) => <div data-testid="dropdown-menu-content" {...props}>{children}</div>,
  DropdownMenuItem: ({ children, ...props }: any) => <div data-testid="dropdown-menu-item" {...props}>{children}</div>,
  DropdownMenuSeparator: (props: any) => <hr data-testid="dropdown-menu-separator" {...props} />,
  DropdownMenuTrigger: ({ children, ...props }: any) => <div data-testid="dropdown-menu-trigger" {...props}>{children}</div>,
}));

import { AssignmentCard } from '@/pages/teacher/AssignmentCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const draftAssignment = {
  id: 'a1',
  title: 'Chapter 5 Homework',
  status: 'draft' as const,
  due_date: '2026-02-01T00:00:00Z',
  total_points: 50,
  course: { id: 'c1', name: 'Mathematics' },
  class_section: { name: 'Grade 5A' },
};

const publishedAssignment = {
  ...draftAssignment,
  id: 'a2',
  status: 'published' as const,
  submission_count: 10,
  graded_count: 5,
};

describe('AssignmentCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <AssignmentCard
        assignment={draftAssignment}
        onPublish={vi.fn()}
        onClose={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders assignment title', () => {
    const { getByText } = wrap(
      <AssignmentCard
        assignment={draftAssignment}
        onPublish={vi.fn()}
        onClose={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(getByText('Chapter 5 Homework')).toBeTruthy();
  });

  it('renders draft badge for draft assignment', () => {
    const { getByText } = wrap(
      <AssignmentCard
        assignment={draftAssignment}
        onPublish={vi.fn()}
        onClose={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(getByText('Draft')).toBeTruthy();
  });

  it('renders submission count when provided', () => {
    const { getByText } = wrap(
      <AssignmentCard
        assignment={publishedAssignment}
        onPublish={vi.fn()}
        onClose={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(getByText('10 submissions')).toBeTruthy();
  });
});
