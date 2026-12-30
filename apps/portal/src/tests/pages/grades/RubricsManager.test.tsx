import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RUBRIC_ACTIVE_TOGGLE_AVAILABLE } from '@/lib/api/rubrics';

const mockUpdateMutate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useRubrics', () => ({
  useRubrics: () => ({
    data: [
      { id: 'r1', name: 'Essay Rubric', description: 'd', max_points: 100, is_active: false, is_template: true },
    ],
    isLoading: false,
    error: null,
    mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(),
  }),
  useUpdateRubric: () => ({ data: [], isLoading: false, error: null, mutate: mockUpdateMutate, mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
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

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, disabled, ...props }: any) => (
    <div data-testid="switch" data-disabled={disabled ? 'true' : 'false'} {...props}>{children}</div>
  )
}));

import RubricsManager from '@/pages/grades/RubricsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('RubricsManager', () => {
  it('lists the rubric row (name, description, max points, Template badge) and its count', () => {
    wrap(<RubricsManager />);
    expect(screen.getByText('1 rubrics')).toBeInTheDocument();
    const row = screen.getByText('Essay Rubric').closest<HTMLElement>('[data-testid="tablerow"]');
    expect(row).not.toBeNull();
    expect(within(row!).getByText('d')).toBeInTheDocument();
    expect(within(row!).getByText('100')).toBeInTheDocument();
    expect(within(row!).getByText('Template')).toBeInTheDocument();
    expect(screen.queryByText('No rubrics')).toBeNull();
  });

  it('gates the active toggle behind the owner-gated flag (disabled, coming-soon)', () => {
    // The migration adding grading_rubrics.is_active has not shipped, so the
    // toggle must be inert until RUBRIC_ACTIVE_TOGGLE_AVAILABLE flips true.
    expect(RUBRIC_ACTIVE_TOGGLE_AVAILABLE).toBe(false);

    wrap(<RubricsManager />);

    const toggle = screen.getByTestId('switch');
    expect(toggle.getAttribute('data-disabled')).toBe('true');
    // The gated toggle is never wired to a mutation.
    expect(mockUpdateMutate).not.toHaveBeenCalled();
  });
});
