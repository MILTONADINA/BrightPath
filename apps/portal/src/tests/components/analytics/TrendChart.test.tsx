import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

type Slot = { children?: React.ReactNode };
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: Slot) => <div>{children}</div>,
  CardContent: ({ children }: Slot) => <div>{children}</div>,
  CardDescription: ({ children }: Slot) => <p>{children}</p>,
  CardHeader: ({ children }: Slot) => <div>{children}</div>,
  CardTitle: ({ children }: Slot) => <h3>{children}</h3>,
}));

const chart = vi.hoisted(() => ({ lineData: vi.fn(), xKey: vi.fn() }));
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: Slot) => <div>{children}</div>,
  LineChart: ({ children, data }: Slot & { data: unknown[] }) => {
    chart.lineData(data);
    return <div data-testid="linechart">{children}</div>;
  },
  XAxis: ({ dataKey }: { dataKey: string }) => {
    chart.xKey(dataKey);
    return null;
  },
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  Legend: () => null,
  Line: ({ dataKey }: { dataKey: string }) => <span data-testid="line">{dataKey}</span>,
}));

import { TrendChart } from '@/components/analytics/TrendChart';

describe('TrendChart', () => {
  it('shows the title and optional description and plots the given data on the value line', () => {
    const data = [{ month: 'Jan', value: 3 }, { month: 'Feb', value: 5 }];
    render(<TrendChart title="Attendance trend" description="Last 6 months" data={data} />);
    expect(screen.getByRole('heading', { name: 'Attendance trend' })).toBeInTheDocument();
    expect(screen.getByText('Last 6 months')).toBeInTheDocument();
    expect(chart.lineData).toHaveBeenLastCalledWith(data);
    expect(screen.getByTestId('line')).toHaveTextContent('value');
  });

  it('uses "date" for the x-axis when the data carries dates, "month" otherwise, and honours xAxisKey', () => {
    render(<TrendChart title="A" data={[{ date: '2026-01-01', value: 1 }]} />);
    expect(chart.xKey).toHaveBeenLastCalledWith('date');
    render(<TrendChart title="B" data={[]} />);
    expect(chart.xKey).toHaveBeenLastCalledWith('month');
    render(<TrendChart title="C" data={[]} xAxisKey="week" dataKey="count" />);
    expect(chart.xKey).toHaveBeenLastCalledWith('week');
  });
});
