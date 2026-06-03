import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ ...props }: any) => <div data-testid="skeleton" {...props} />,
}));

import { RiskIndicatorCards } from '@/components/analytics/RiskIndicatorCards';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockStats = {
  totalStudents: 120,
  criticalRisk: 5,
  highRisk: 10,
  moderateRisk: 20,
  activeAlerts: 8,
  unacknowledgedAlerts: 3,
};

describe('RiskIndicatorCards', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<RiskIndicatorCards stats={mockStats} isLoading={false} />);
    expect(container).toBeTruthy();
  });

  it('shows skeletons when loading', () => {
    const { getAllByTestId } = wrap(<RiskIndicatorCards stats={undefined} isLoading={true} />);
    expect(getAllByTestId('skeleton').length).toBeGreaterThan(0);
  });

  it('displays total students count', () => {
    const { getByText } = wrap(<RiskIndicatorCards stats={mockStats} isLoading={false} />);
    expect(getByText('120')).toBeTruthy();
  });

  it('displays critical risk count', () => {
    const { getByText } = wrap(<RiskIndicatorCards stats={mockStats} isLoading={false} />);
    expect(getByText('5')).toBeTruthy();
  });

  it('displays active alerts count', () => {
    const { getByText } = wrap(<RiskIndicatorCards stats={mockStats} isLoading={false} />);
    expect(getByText('8')).toBeTruthy();
  });

  it('shows unacknowledged alerts when present', () => {
    const { getByText } = wrap(<RiskIndicatorCards stats={mockStats} isLoading={false} />);
    expect(getByText(/3 unacknowledged/i)).toBeTruthy();
  });

  it('renders with zero values when stats is undefined', () => {
    const { getAllByText } = wrap(<RiskIndicatorCards stats={undefined} isLoading={false} />);
    expect(getAllByText('0').length).toBeGreaterThan(0);
  });

  it('renders five card sections', () => {
    const { getAllByTestId } = wrap(<RiskIndicatorCards stats={mockStats} isLoading={false} />);
    expect(getAllByTestId('card').length).toBe(5);
  });

  it('shows card titles', () => {
    const { getByText } = wrap(<RiskIndicatorCards stats={mockStats} isLoading={false} />);
    expect(getByText('Total Students')).toBeTruthy();
    expect(getByText('Critical Risk')).toBeTruthy();
    expect(getByText('High Risk')).toBeTruthy();
    expect(getByText('Moderate Risk')).toBeTruthy();
    expect(getByText('Active Alerts')).toBeTruthy();
  });
});
