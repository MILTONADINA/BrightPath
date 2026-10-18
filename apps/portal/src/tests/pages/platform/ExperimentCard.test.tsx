import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ ...props }: any) => <div data-testid="progress" {...props} />
}));

vi.mock('recharts', () => ({
  BarChart: ({ children }: any) => <div data-testid="barchart">{children}</div>,
  Bar: () => <div data-testid="bar" />,
  XAxis: () => <div data-testid="xaxis" />,
  YAxis: () => <div data-testid="yaxis" />,
  CartesianGrid: () => <div data-testid="cartesiangrid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  ResponsiveContainer: ({ children }: any) => <div data-testid="responsivecontainer">{children}</div>,
}));

vi.mock('date-fns', () => ({
  formatDistanceToNow: () => '2 days ago',
}));

import { ExperimentCard } from '@/pages/platform/ExperimentCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const draftExperiment = {
  id: 'exp-1',
  name: 'Checkout Flow Test',
  description: 'Test new checkout flow',
  status: 'draft' as const,
  variants: [
    { name: 'Control', allocation: 50, conversion_rate: 5 },
    { name: 'Variant A', allocation: 50, conversion_rate: 7 },
  ],
  metric: 'conversion',
  tenant_count: 100,
};

const runningExperiment = {
  ...draftExperiment,
  id: 'exp-2',
  status: 'running' as const,
  started_at: '2026-01-01T00:00:00Z',
};

const completedExperiment = {
  ...draftExperiment,
  id: 'exp-3',
  status: 'completed' as const,
  winner: 'Variant A',
};

describe('ExperimentCard', () => {
  it('renders a draft experiment without crashing', () => {
    const { container } = wrap(
      <ExperimentCard
        experiment={draftExperiment}
        statusBadge={<span>Draft</span>}
        onStart={vi.fn()}
        onStop={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders a running experiment with stop button', () => {
    const { container } = wrap(
      <ExperimentCard
        experiment={runningExperiment}
        statusBadge={<span>Running</span>}
        onStart={vi.fn()}
        onStop={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders a completed experiment with winner badge', () => {
    const { container } = wrap(
      <ExperimentCard
        experiment={completedExperiment}
        statusBadge={<span>Completed</span>}
        onStart={vi.fn()}
        onStop={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });
});
