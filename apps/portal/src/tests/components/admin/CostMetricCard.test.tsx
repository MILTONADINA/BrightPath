import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { SvgIconComponent } from '@mui/icons-material';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div data-testid="card-content">{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />,
}));

import { CostMetricCard } from '@/components/admin/CostMetricCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

// Create a simple mock icon component matching SvgIconComponent interface
const MockIcon = ((_props: any) => <svg data-testid="metric-icon" />) as unknown as SvgIconComponent;

const defaultMetrics = {
  current: 100,
  estimated: 150,
  limit: 200,
};

describe('CostMetricCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <CostMetricCard
        title="API Calls"
        icon={MockIcon}
        metrics={defaultMetrics}
        formatValue={(v) => `${v} calls`}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows the title', () => {
    wrap(
      <CostMetricCard
        title="API Calls"
        icon={MockIcon}
        metrics={defaultMetrics}
        formatValue={(v) => `${v} calls`}
      />
    );
    expect(screen.getByTestId('card-title')).toHaveTextContent('API Calls');
  });

  it('shows current metric value', () => {
    wrap(
      <CostMetricCard
        title="API Calls"
        icon={MockIcon}
        metrics={defaultMetrics}
        formatValue={(v) => `${v} calls`}
      />
    );
    expect(screen.getByText('100 calls')).toBeInTheDocument();
  });

  it('shows estimated metric value', () => {
    wrap(
      <CostMetricCard
        title="API Calls"
        icon={MockIcon}
        metrics={defaultMetrics}
        formatValue={(v) => `${v} calls`}
      />
    );
    expect(screen.getByText('150 calls')).toBeInTheDocument();
  });

  it('renders progress bar when limit is set', () => {
    wrap(
      <CostMetricCard
        title="API Calls"
        icon={MockIcon}
        metrics={defaultMetrics}
        formatValue={(v) => `${v}`}
      />
    );
    expect(screen.getByTestId('progress')).toBeInTheDocument();
  });

  it('does not render progress bar when limit is null', () => {
    wrap(
      <CostMetricCard
        title="API Calls"
        icon={MockIcon}
        metrics={{ current: 100, estimated: 150, limit: null }}
        formatValue={(v) => `${v}`}
      />
    );
    expect(screen.queryByTestId('progress')).toBeNull();
  });

  it('shows Over Limit badge when estimated exceeds limit', () => {
    wrap(
      <CostMetricCard
        title="API Calls"
        icon={MockIcon}
        metrics={{ current: 100, estimated: 250, limit: 200 }}
        formatValue={(v) => `${v}`}
      />
    );
    expect(screen.getByText('Over Limit')).toBeInTheDocument();
  });

  it('does not show Over Limit badge when within limit', () => {
    wrap(
      <CostMetricCard
        title="API Calls"
        icon={MockIcon}
        metrics={{ current: 100, estimated: 150, limit: 200 }}
        formatValue={(v) => `${v}`}
      />
    );
    expect(screen.queryByText('Over Limit')).toBeNull();
  });

  it('shows limit value', () => {
    wrap(
      <CostMetricCard
        title="API Calls"
        icon={MockIcon}
        metrics={defaultMetrics}
        formatValue={(v) => `${v}`}
      />
    );
    expect(screen.getByText(/Limit: 200/)).toBeInTheDocument();
  });

  it('uses formatLimit when provided', () => {
    wrap(
      <CostMetricCard
        title="Storage"
        icon={MockIcon}
        metrics={defaultMetrics}
        formatValue={(v) => `${v} MB`}
        formatLimit={(limit) => `${limit} MB cap`}
      />
    );
    expect(screen.getByText(/200 MB cap/)).toBeInTheDocument();
  });

  it('shows Current label', () => {
    wrap(
      <CostMetricCard
        title="API Calls"
        icon={MockIcon}
        metrics={defaultMetrics}
        formatValue={(v) => `${v}`}
      />
    );
    expect(screen.getByText('Current:')).toBeInTheDocument();
  });

  it('shows Estimated label', () => {
    wrap(
      <CostMetricCard
        title="API Calls"
        icon={MockIcon}
        metrics={defaultMetrics}
        formatValue={(v) => `${v}`}
      />
    );
    expect(screen.getByText('Estimated:')).toBeInTheDocument();
  });

  it('renders the icon', () => {
    wrap(
      <CostMetricCard
        title="API Calls"
        icon={MockIcon}
        metrics={defaultMetrics}
        formatValue={(v) => `${v}`}
      />
    );
    expect(screen.getByTestId('metric-icon')).toBeInTheDocument();
  });
});
