import { describe, it, expect, vi, afterEach } from 'vitest';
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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

// Mutable so the suite can render real rows instead of only the spinner.
const wire = vi.hoisted(() => ({
  comparisons: null as unknown,
  loading: true,
  sections: null as unknown,
  error: null as Error | null,
  refetch: vi.fn(),
}));

vi.mock('@/hooks/useAdvancedAnalytics', () => ({
  useClassComparison: () => ({ data: wire.comparisons, isLoading: wire.loading, error: wire.error, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: wire.refetch })
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => ({ data: wire.sections, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useDepartments', () => ({
  useDepartments: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ children, ...props }: any) => <div data-testid="checkbox" {...props}>{children}</div>
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scrollarea" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

import { ClassComparisonCard } from '@/components/analytics/ClassComparisonCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// GET /analytics/class-comparisons returns
// { classId, className, studentCount, averageScore, passRate, totalGrades }.
// The card read `class`, `attendance`, `behavior`, `trend`, `change` and
// `rank` — six names the endpoint has never emitted — so the class heading
// rendered blank, the rank chip rendered "#", "+undefined% from last term"
// appeared under every row, and the Attendance/Behavior bars sat at 0% for a
// school with real attendance (Progress defaults undefined to 0).
const ROWS = [
  { classId: 'sec-1', className: 'Form 4 East', studentCount: 30, averageScore: 82, passRate: 91, totalGrades: 120 },
  { classId: 'sec-2', className: 'Form 3 West', studentCount: 28, averageScore: 74, passRate: 80, totalGrades: 96 },
];

describe('ClassComparisonCard', () => {
  afterEach(() => {
    wire.comparisons = null;
    wire.loading = true;
    wire.sections = null;
    wire.error = null;
    wire.refetch.mockClear();
  });

  it('shows only the spinner while comparisons load, with no empty-data claim', () => {
    const { getByTestId, queryByText } = wrap(<ClassComparisonCard />);
    expect(getByTestId('loadingspinner')).toBeTruthy();
    expect(queryByText('No data available for comparison')).toBeNull();
    expect(queryByText('Form 4 East')).toBeNull();
  });

  it('REGRESSION: renders the class NAME the endpoint actually sends', () => {
    wire.loading = false;
    wire.comparisons = ROWS;
    const { container } = wrap(<ClassComparisonCard />);
    expect(container.textContent).toContain('Form 4 East');
    expect(container.textContent).toContain('Form 3 West');
    expect(container.textContent).not.toContain('No data available for comparison');
  });

  it('REGRESSION: shows real pass-rate and student counts, not 0%-pinned bars', () => {
    wire.loading = false;
    wire.comparisons = ROWS;
    const { container } = wrap(<ClassComparisonCard />);
    expect(container.textContent).toContain('91%');
    expect(container.textContent).toContain('30 students');
    // The two invented metric columns are gone.
    expect(container.textContent).not.toContain('Behavior');
    expect(container.textContent).not.toContain('from last term');
    expect(container.textContent).not.toContain('undefined');
  });

  it('numbers the rows by position, since the list arrives sorted', () => {
    wire.loading = false;
    wire.comparisons = ROWS;
    const { getAllByTestId } = wrap(<ClassComparisonCard />);
    const badges = getAllByTestId('badge').map((b) => b.textContent);
    // Rank 1 is a trophy icon; rank 2 is a "#2" chip. A bare "#" is the bug.
    expect(badges).toContain('#2');
    expect(badges).not.toContain('#');
  });

  it('renders an honest empty state when the tenant has no comparisons', () => {
    wire.loading = false;
    wire.comparisons = [];
    const { container } = wrap(<ClassComparisonCard />);
    expect(container.textContent).toContain('No data available for comparison');
  });

  it('renders a retryable failure instead of the honest empty state', () => {
    wire.loading = false;
    wire.comparisons = undefined;
    wire.error = new Error('comparison read failed');
    wrap(<ClassComparisonCard />);
    expect(screen.getByText('Class comparison unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No data available for comparison')).toBeNull();
  });
});
