import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h2 data-testid="card-title" {...props}>{children}</h2>,
  CardDescription: ({ children, ...props }: any) => <p data-testid="card-description" {...props}>{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, ...props }: any) => (
    <button data-testid="button" onClick={onClick} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => <span data-testid="badge" data-variant={variant} {...props}>{children}</span>,
}));

import { OwnerOverviewCard, NetworkMetricsCard } from '@/components/owner/OwnerStatsCards';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const overviewProps = {
  organizationName: 'Bright Academy Group',
  totalSchools: 5,
  totalStudents: 2500,
  totalStaff: 180,
  subscriptionName: 'Enterprise',
  renewalDate: '2027-01-01',
};

const metricsProps = {
  recentEnrollments: 320,
  collectionRates: [
    { schoolId: 's1', schoolName: 'Westside High', rate: 92 },
    { schoolId: 's2', schoolName: 'Eastview Primary', rate: 85 },
    { schoolId: 's3', schoolName: 'Central Academy', rate: 78 },
    { schoolId: 's4', schoolName: 'North Campus', rate: 70 },
  ],
  onViewAnalytics: vi.fn(),
};

describe('OwnerOverviewCard', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders without crashing', () => {
    const { container } = wrap(<OwnerOverviewCard {...overviewProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Organization Overview title', () => {
    wrap(<OwnerOverviewCard {...overviewProps} />);
    expect(screen.getByText('Organization Overview')).toBeTruthy();
  });

  it('shows organization name as description', () => {
    wrap(<OwnerOverviewCard {...overviewProps} />);
    expect(screen.getByText('Bright Academy Group')).toBeTruthy();
  });

  it('shows Total Schools label', () => {
    wrap(<OwnerOverviewCard {...overviewProps} />);
    expect(screen.getByText('Total Schools')).toBeTruthy();
  });

  it('shows totalSchools value', () => {
    wrap(<OwnerOverviewCard {...overviewProps} />);
    expect(screen.getByText('5')).toBeTruthy();
  });

  it('shows Total Students label', () => {
    wrap(<OwnerOverviewCard {...overviewProps} />);
    expect(screen.getByText('Total Students')).toBeTruthy();
  });

  it('shows totalStudents value', () => {
    wrap(<OwnerOverviewCard {...overviewProps} />);
    expect(screen.getByText('2500')).toBeTruthy();
  });

  it('shows Total Staff label', () => {
    wrap(<OwnerOverviewCard {...overviewProps} />);
    expect(screen.getByText('Total Staff')).toBeTruthy();
  });

  it('shows Subscription label', () => {
    wrap(<OwnerOverviewCard {...overviewProps} />);
    expect(screen.getByText('Subscription')).toBeTruthy();
  });

  it('shows subscription name badge', () => {
    wrap(<OwnerOverviewCard {...overviewProps} />);
    expect(screen.getByText('Enterprise')).toBeTruthy();
  });

  it('shows renewal date when provided', () => {
    wrap(<OwnerOverviewCard {...overviewProps} />);
    expect(screen.getByText(/Renews:/)).toBeTruthy();
  });

  it('does not show renewal date when null', () => {
    wrap(<OwnerOverviewCard {...overviewProps} renewalDate={null} />);
    expect(screen.queryByText(/Renews:/)).toBeNull();
  });
});

describe('NetworkMetricsCard', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders without crashing', () => {
    const { container } = wrap(<NetworkMetricsCard {...metricsProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Network-Wide Metrics title', () => {
    wrap(<NetworkMetricsCard {...metricsProps} />);
    expect(screen.getByText('Network-Wide Metrics')).toBeTruthy();
  });

  it('shows Aggregated analytics description', () => {
    wrap(<NetworkMetricsCard {...metricsProps} />);
    expect(screen.getByText(/Aggregated analytics across all schools/)).toBeTruthy();
  });

  it('shows Recent Enrollments label', () => {
    wrap(<NetworkMetricsCard {...metricsProps} />);
    expect(screen.getByText(/Recent Enrollments/)).toBeTruthy();
  });

  it('shows recentEnrollments value', () => {
    wrap(<NetworkMetricsCard {...metricsProps} />);
    expect(screen.getByText('320')).toBeTruthy();
  });

  it('shows Fee Collection Rates label', () => {
    wrap(<NetworkMetricsCard {...metricsProps} />);
    expect(screen.getByText('Fee Collection Rates')).toBeTruthy();
  });

  it('shows first 3 collection rates (slice)', () => {
    wrap(<NetworkMetricsCard {...metricsProps} />);
    expect(screen.getByText('Westside High')).toBeTruthy();
    expect(screen.getByText('Eastview Primary')).toBeTruthy();
    expect(screen.getByText('Central Academy')).toBeTruthy();
    expect(screen.queryByText('North Campus')).toBeNull();
  });

  it('shows View Network Analytics button', () => {
    wrap(<NetworkMetricsCard {...metricsProps} />);
    expect(screen.getByText(/View Network Analytics/)).toBeTruthy();
  });

  it('calls onViewAnalytics when button is clicked', () => {
    const onViewAnalytics = vi.fn();
    wrap(<NetworkMetricsCard {...metricsProps} onViewAnalytics={onViewAnalytics} />);
    fireEvent.click(screen.getByText(/View Network Analytics/));
    expect(onViewAnalytics).toHaveBeenCalled();
  });
});
