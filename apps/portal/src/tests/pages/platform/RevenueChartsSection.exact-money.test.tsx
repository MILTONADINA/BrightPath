import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// Exercise the real tooltip formatter with approximate plotting coordinates
// and the original decimal source row, without relying on browser layout.
vi.mock('recharts', () => {
  const Container = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  const Empty = () => null;
  return {
    ResponsiveContainer: Container, LineChart: Container, PieChart: Container,
    BarChart: Container, Pie: Container, Line: Empty, Bar: Empty, Cell: Empty,
    XAxis: Empty, YAxis: Empty, CartesianGrid: Empty,
    Tooltip: ({ formatter }: {
      formatter: (value: number, name: string, item: { payload: { revenue: string } }) => [string, string];
    }) => <output>{formatter(0.30000000000000004, 'chartRevenue', { payload: { revenue: '0.30' } })[0]}</output>,
  };
});

import { RevenueTrendChart, RevenueByPlanChart, RevenueByCountryChart } from '@/pages/platform/RevenueChartsSection';

describe('revenue tooltip exact source amounts', () => {
  it('formats monthly revenue from its original decimal string', () => {
    render(<RevenueTrendChart monthlyRevenue={[{ month: '2026-11', revenue: '0.30', currency: 'KES' }]} />);
    expect(screen.getByRole('status')).toHaveTextContent('KSh 0.3');
  });
  it('formats plan MRR from its original decimal string', () => {
    render(<RevenueByPlanChart revenueByPlan={[{ name: 'Basic', tier: 'basic', count: 1, revenue: '0.30' }]} />);
    expect(screen.getByRole('status')).toHaveTextContent('$ 0.3');
  });
  it('formats country MRR from its original decimal string', () => {
    render(<RevenueByCountryChart revenueByCountry={[{ country: 'Kenya', count: 1, revenue: '0.30', currency: 'KES' }]} />);
    expect(screen.getByRole('status')).toHaveTextContent('KSh 0.3');
  });
});
