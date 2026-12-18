import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { BarChart, Bar } from 'recharts';
import type { LegendPayload } from 'recharts';

// jsdom has no layout, so the real ResponsiveContainer measures 0x0 and never
// renders its children; pass them straight through so legend content is visible.
vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return { ...actual, ResponsiveContainer: ({ children }: { children: ReactNode }) => <div data-testid="responsive">{children}</div> };
});

import {
  ChartContainer,
  ChartLegendContent,
  useChart,
  getPayloadConfigFromPayload,
  type ChartConfig,
} from '@/components/ui/chart';

const chartConfig: ChartConfig = {
  revenue: { label: 'Revenue', color: '#3b82f6' },
};

const rootVar = (name: string) => document.documentElement.style.getPropertyValue(name);

describe('ChartContainer', () => {
  it('wraps the chart in a data-chart root derived from the id prop, with the className', () => {
    const { container } = render(
      <ChartContainer id="sales" config={chartConfig} className="my-chart">
        <BarChart data={[{ revenue: 100 }]}><Bar dataKey="revenue" /></BarChart>
      </ChartContainer>,
    );
    const root = container.querySelector('[data-chart]');
    expect(root).toHaveAttribute('data-chart', 'chart-sales');
    expect(root).toHaveClass('my-chart');
  });

  it('generates a colon-free chart id when no id is given', () => {
    const { container } = render(
      <ChartContainer config={chartConfig}>
        <BarChart data={[]}><Bar dataKey="revenue" /></BarChart>
      </ChartContainer>,
    );
    const id = container.querySelector('[data-chart]')?.getAttribute('data-chart') ?? '';
    expect(id).toMatch(/^chart-/);
    expect(id).not.toContain(':');
  });
});

describe('ChartStyle (CSS colour variables)', () => {
  it('publishes each configured colour as --color-<key> while mounted and removes it on unmount', () => {
    const { unmount } = render(
      <ChartContainer config={chartConfig}>
        <BarChart data={[]}><Bar dataKey="revenue" /></BarChart>
      </ChartContainer>,
    );
    expect(rootVar('--color-revenue')).toBe('#3b82f6');
    unmount();
    expect(rootVar('--color-revenue')).toBe('');
  });

  it('uses the light theme colour for the default variable of a themed series', () => {
    const themedConfig: ChartConfig = { sales: { label: 'Sales', theme: { light: '#000', dark: '#fff' } } };
    const { unmount } = render(
      <ChartContainer config={themedConfig}>
        <BarChart data={[]}><Bar dataKey="sales" /></BarChart>
      </ChartContainer>,
    );
    expect(rootVar('--color-sales')).toBe('#000');
    unmount();
  });

  it('rejects an unsafe colour value instead of injecting it', () => {
    const unsafe: ChartConfig = { evil: { label: 'Evil', color: 'url(javascript:alert(1))' } };
    const { unmount } = render(
      <ChartContainer config={unsafe}>
        <BarChart data={[]}><Bar dataKey="evil" /></BarChart>
      </ChartContainer>,
    );
    expect(rootVar('--color-evil')).toBe('');
    unmount();
  });
});

describe('ChartLegendContent', () => {
  const LegendProbe = ({ payload }: { payload: LegendPayload[] }) => <ChartLegendContent payload={payload} />;

  it('renders nothing for an empty payload', () => {
    render(
      <ChartContainer config={chartConfig}>
        <LegendProbe payload={[]} />
      </ChartContainer>,
    );
    expect(screen.getByTestId('responsive')).toBeEmptyDOMElement();
  });

  it('labels each payload item with its configured series label', () => {
    render(
      <ChartContainer config={chartConfig}>
        <LegendProbe payload={[{ value: 'revenue', dataKey: 'revenue', color: '#3b82f6', type: 'square' }]} />
      </ChartContainer>,
    );
    expect(screen.getByText('Revenue')).toBeInTheDocument();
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

describe('useChart', () => {
  it('throws when used outside ChartContainer', () => {
    const TestComponent = () => {
      useChart();
      return <div />;
    };
    expect(() => render(<TestComponent />)).toThrow('useChart must be used within a <ChartContainer />');
  });
});
