import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('recharts', () => ({
  BarChart: ({ children }: any) => <div data-testid="bar-chart">{children}</div>,
  Bar: ({ dataKey, name }: any) => <div data-testid="bar" data-key={dataKey} data-name={name} />,
  XAxis: ({ dataKey }: any) => <div data-testid="x-axis" data-key={dataKey} />,
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: () => <div data-testid="cartesian-grid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  Legend: () => <div data-testid="legend" />,
  ResponsiveContainer: ({ children }: any) => <div data-testid="responsive-container">{children}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

import { GradeDistributionChart } from '@/components/grades/GradeDistributionChart';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const sampleData = [
  { range: '0-20', count: 3 },
  { range: '21-40', count: 5 },
  { range: '41-60', count: 12 },
  { range: '61-80', count: 20 },
  { range: '81-100', count: 10 },
];

describe('GradeDistributionChart', () => {
  it('renders the card', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Grade Distribution title', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    expect(screen.getByText('Grade Distribution')).toBeTruthy();
  });

  it('shows description text', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    expect(screen.getByText('Distribution of grades across score ranges')).toBeTruthy();
  });

  it('renders ResponsiveContainer', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    expect(screen.getByTestId('responsive-container')).toBeTruthy();
  });

  it('renders BarChart', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    expect(screen.getByTestId('bar-chart')).toBeTruthy();
  });

  it('renders Bar component', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    expect(screen.getByTestId('bar')).toBeTruthy();
  });

  it('Bar has correct dataKey', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    const bar = screen.getByTestId('bar');
    expect(bar.getAttribute('data-key')).toBe('count');
  });

  it('Bar has correct name', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    const bar = screen.getByTestId('bar');
    expect(bar.getAttribute('data-name')).toBe('Number of Students');
  });

  it('renders XAxis', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    expect(screen.getByTestId('x-axis')).toBeTruthy();
  });

  it('XAxis uses range as dataKey', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    const axis = screen.getByTestId('x-axis');
    expect(axis.getAttribute('data-key')).toBe('range');
  });

  it('renders YAxis', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    expect(screen.getByTestId('y-axis')).toBeTruthy();
  });

  it('renders CartesianGrid', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    expect(screen.getByTestId('cartesian-grid')).toBeTruthy();
  });

  it('renders Tooltip', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    expect(screen.getByTestId('tooltip')).toBeTruthy();
  });

  it('renders Legend', () => {
    wrap(<GradeDistributionChart data={sampleData} />);
    expect(screen.getByTestId('legend')).toBeTruthy();
  });

  it('renders with empty data without crashing', () => {
    wrap(<GradeDistributionChart data={[]} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });
});
