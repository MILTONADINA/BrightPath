import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'hod' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

vi.mock('@/hooks/useMeanScores', () => ({
  useMeanScores: () => ({ data: [], isLoading: false, error: null }),
  useAssessmentCoverage: () => ({ data: [], isLoading: false, error: null }),
  useComputeMeanScores: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => <div data-testid="pageheader"><h1>{title}</h1><p>{description}</p></div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

import MeanScoresDashboard from '@/pages/hod/MeanScoresDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MeanScoresDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<MeanScoresDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders page header', () => {
    const { getByTestId } = wrap(<MeanScoresDashboard />);
    expect(getByTestId('pageheader')).toBeTruthy();
  });

  it('renders parameter inputs', () => {
    const { getAllByTestId } = wrap(<MeanScoresDashboard />);
    expect(getAllByTestId('input').length).toBeGreaterThanOrEqual(2);
  });

  it('renders metric summary cards', () => {
    const { getAllByTestId } = wrap(<MeanScoresDashboard />);
    expect(getAllByTestId('card').length).toBeGreaterThan(0);
  });

  it('renders Recompute button', () => {
    const { getAllByTestId } = wrap(<MeanScoresDashboard />);
    expect(getAllByTestId('button').length).toBeGreaterThan(0);
  });

  // R85 dead-UI guard: the mean-scores backend is not built, so the page is
  // gated behind a Coming-soon alert with the Recompute action disabled — it
  // must never POST /grades/mean-scores/compute (404).
  it('shows the Coming-soon guard and disables Recompute', () => {
    const { getByText, getByRole } = wrap(<MeanScoresDashboard />);
    expect(getByText('Coming soon')).toBeTruthy();
    expect(
      getByRole('button', { name: /Recompute/i }).hasAttribute('disabled'),
    ).toBe(true);
  });
});
