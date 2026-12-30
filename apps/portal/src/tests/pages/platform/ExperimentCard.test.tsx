import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';
import { subDays } from 'date-fns';

type ChartProps = { data?: object[]; children?: ReactNode };

// jsdom has no layout, so recharts draws nothing; expose the chart's data series instead.
vi.mock('recharts', () => {
  const none = () => null;
  return {
    ResponsiveContainer: ({ children }: ChartProps) => <div>{children}</div>,
    BarChart: ({ data }: ChartProps) => <output data-testid="variant-chart">{JSON.stringify(data)}</output>,
    Bar: none,
    XAxis: none,
    YAxis: none,
    CartesianGrid: none,
    Tooltip: none,
  };
});

import { ExperimentCard } from '@/pages/platform/ExperimentCard';

type Props = ComponentProps<typeof ExperimentCard>;
type Experiment = Props['experiment'];

const base: Experiment = {
  id: 'exp-1',
  name: 'Checkout copy',
  description: 'Does shorter copy convert better?',
  status: 'draft',
  variants: [
    { name: 'Control', allocation: 50, conversion_rate: 12 },
    { name: 'Short', allocation: 50, conversion_rate: 18 },
  ],
  metric: 'trial_to_paid',
  tenant_count: 42,
};

const onStart = vi.fn<(id: string) => void>();
const onStop = vi.fn<(id: string) => void>();

function renderCard(experiment: Partial<Experiment> = {}) {
  return render(
    <ExperimentCard
      experiment={{ ...base, ...experiment }}
      statusBadge={<span>status-badge</span>}
      onStart={onStart}
      onStop={onStop}
    />,
  );
}

beforeEach(() => {
  onStart.mockReset();
  onStop.mockReset();
});

describe('ExperimentCard', () => {
  it('shows the experiment name, description, metric, tenant count and supplied status badge', () => {
    renderCard();
    expect(screen.getByText('Checkout copy')).toBeInTheDocument();
    expect(screen.getByText('Does shorter copy convert better?')).toBeInTheDocument();
    expect(screen.getByText(/trial_to_paid/)).toBeInTheDocument();
    expect(screen.getByText(/Tenants:/).parentElement).toHaveTextContent('Metric: trial_to_paid • Tenants: 42');
    expect(screen.getByText('status-badge')).toBeInTheDocument();
  });

  it('lists every variant with its allocation, conversion rate and a progress bar at that rate', () => {
    renderCard();
    expect(screen.getByText('Control (50%)')).toBeInTheDocument();
    expect(screen.getByText('12%')).toBeInTheDocument();
    expect(screen.getByText('Short (50%)')).toBeInTheDocument();
    expect(screen.getByText('18%')).toBeInTheDocument();
    const bars = screen.getAllByRole('progressbar');
    expect(bars.map((b) => b.getAttribute('aria-valuenow'))).toEqual(['12', '18']);
    expect(JSON.parse(screen.getByTestId('variant-chart').textContent ?? '[]')).toEqual(base.variants);
  });

  it('a draft offers Start (not Stop) and starts exactly this experiment', () => {
    renderCard({ status: 'draft' });
    expect(screen.queryByRole('button', { name: /stop/i })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /start/i }));
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStart).toHaveBeenCalledWith('exp-1');
    expect(onStop).not.toHaveBeenCalled();
  });

  it('a running experiment offers Stop (not Start) and stops exactly this experiment', () => {
    renderCard({ status: 'running', started_at: subDays(new Date(), 3).toISOString() });
    expect(screen.queryByRole('button', { name: /start/i })).toBeNull();
    expect(screen.getByText('Started 3 days ago')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /stop/i }));
    expect(onStop).toHaveBeenCalledWith('exp-1');
    expect(onStart).not.toHaveBeenCalled();
  });

  it.each(['completed', 'stopped'] as const)('a %s experiment offers no start or stop action', (status) => {
    renderCard({ status });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('announces the winner when one is declared, and omits start time when never started', () => {
    renderCard({ status: 'completed', winner: 'Short' });
    expect(screen.getByText('Winner: Short')).toBeInTheDocument();
    expect(screen.queryByText(/^Started/)).toBeNull();
  });

  it('shows no winner badge while undecided', () => {
    renderCard();
    expect(screen.queryByText(/^Winner:/)).toBeNull();
  });
});
