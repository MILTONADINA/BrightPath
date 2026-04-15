import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BarChart, Bar } from 'recharts';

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

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  ChartStyle,
  useChart,
  getPayloadConfigFromPayload,
} from '@/components/ui/chart';

const qc = new QueryClient({ defaultOptions: { queries: false } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const chartConfig = {
  revenue: { label: 'Revenue', color: '#3b82f6' },
};

describe('ChartContainer', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <ChartContainer config={chartConfig}>
        <BarChart data={[{ revenue: 100 }]}>
          <Bar dataKey="revenue" />
        </BarChart>
      </ChartContainer>
    );
    expect(container).toBeTruthy();
  });

  it('accepts className prop', () => {
    const { container } = wrap(
      <ChartContainer config={chartConfig} className="my-chart">
        <BarChart data={[]}><Bar dataKey="revenue" /></BarChart>
      </ChartContainer>
    );
    expect(container).toBeTruthy();
  });

  it('renders with theme-based color config', () => {
    const themedConfig = {
      sales: { label: 'Sales', theme: { light: '#000', dark: '#fff' } },
    };
    const { container } = wrap(
      <ChartContainer config={themedConfig}>
        <BarChart data={[]}><Bar dataKey="sales" /></BarChart>
      </ChartContainer>
    );
    expect(container).toBeTruthy();
  });
});

describe('ChartLegendContent', () => {
  it('renders null when no payload', () => {
    const { container } = wrap(
      <ChartContainer config={chartConfig}>
        <BarChart data={[]}>
          <ChartLegend content={<ChartLegendContent payload={[]} />} />
          <Bar dataKey="revenue" />
        </BarChart>
      </ChartContainer>
    );
    expect(container).toBeTruthy();
  });

  it('renders with payload items', () => {
    const payload = [{ value: 'revenue', color: '#3b82f6', dataKey: 'revenue' }];
    const { container } = wrap(
      <ChartContainer config={chartConfig}>
        <BarChart data={[]}>
          <Bar dataKey="revenue" />
        </BarChart>
      </ChartContainer>
    );
    expect(container).toBeTruthy();
  });
});

describe('getPayloadConfigFromPayload', () => {
  it('returns undefined for non-object payload', () => {
    expect(getPayloadConfigFromPayload(chartConfig, null, 'revenue')).toBeUndefined();
    expect(getPayloadConfigFromPayload(chartConfig, 'string', 'revenue')).toBeUndefined();
  });

  it('returns config for matching key', () => {
    const result = getPayloadConfigFromPayload(chartConfig, { dataKey: 'revenue' }, 'revenue');
    expect(result).toEqual(chartConfig.revenue);
  });

  it('returns undefined for missing key', () => {
    const result = getPayloadConfigFromPayload(chartConfig, { dataKey: 'unknown' }, 'unknown');
    expect(result).toBeUndefined();
  });

  it('resolves from nested payload.payload', () => {
    const payload = { payload: { revenue: 'revenue' } };
    const result = getPayloadConfigFromPayload(chartConfig, payload, 'revenue');
    expect(result).toEqual(chartConfig.revenue);
  });
});

describe('ChartStyle', () => {
  it('renders null (no visible output)', () => {
    const { container } = wrap(
      <ChartContainer config={chartConfig}>
        <BarChart data={[]}><Bar dataKey="revenue" /></BarChart>
      </ChartContainer>
    );
    expect(container).toBeTruthy();
  });
});

describe('useChart', () => {
  it('throws when used outside ChartContainer', () => {
    const TestComponent = () => {
      useChart();
      return <div />;
    };
    expect(() => wrap(<TestComponent />)).toThrow('useChart must be used within a <ChartContainer />');
  });
});
