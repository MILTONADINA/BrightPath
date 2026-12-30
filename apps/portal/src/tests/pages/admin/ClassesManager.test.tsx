import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const classesHook = vi.hoisted(() => ({ state: { classes: [] as unknown[], isLoading: false, error: null as Error | null } }));
vi.mock('@/hooks/useClasses', () => ({
  useClasses: () => classesHook.state
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import ClassesManager from '@/pages/admin/ClassesManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ClassesManager', () => {
  beforeEach(() => {
    Object.assign(classesHook.state, { classes: [], isLoading: false, error: null });
  });

  const tile = (label: string) => screen.getByText(label).closest('[data-testid="card"]');

  it('shows the Classes Manager header and the no-classes empty state for an empty read', () => {
    wrap(<ClassesManager />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Classes Manager');
    expect(screen.getByText('No classes')).toBeInTheDocument();
    expect(screen.queryByTestId('table')).toBeNull();
  });

  it('renders a row per class with fallbacks and counts classes with a room', () => {
    classesHook.state.classes = [
      { id: 'c1', name: 'Form 1A', room_number: 'R12', capacity: 40, grade_levels: { name: 'Form 1' }, _count: { student_enrollments: 38 } },
      { id: 'c2', name: 'Form 1B' },
    ];
    wrap(<ClassesManager />);
    expect(screen.getByText('Form 1A')).toBeInTheDocument();
    expect(screen.getByText('Form 1B')).toBeInTheDocument();
    expect(tile('Total Students')).toHaveTextContent('38');
    expect(screen.getByText('R12')).toBeInTheDocument();
    expect(tile('Total Classes')).toHaveTextContent('2');
    expect(tile('With Room')).toHaveTextContent('1');
    expect(screen.getByText('2 classes')).toBeInTheDocument();
  });

  it('shows the load-failure state when the classes read fails', () => {
    classesHook.state.error = new Error('denied');
    wrap(<ClassesManager />);
    expect(screen.getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(screen.queryByText('No classes')).toBeNull();
  });
});
