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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

// Mock the chart context
vi.mock('@/components/ui/chart', () => ({
  useChart: () => ({
    config: {
      revenue: { label: 'Revenue', color: '#2563eb' },
    },
  }),
  getPayloadConfigFromPayload: (_config: any, _item: any, key: string) => ({
    label: key,
    color: '#2563eb',
  }),
}));

vi.mock('recharts', () => ({
  Tooltip: ({ children }: any) => <div>{children}</div>,
}));

import { ChartTooltipContent } from '@/components/ui/ChartTooltipContent';
import type { TooltipPayloadEntry } from 'recharts';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

// recharts 3 tooltip entries carry the id of the graphical item they belong to.
const mockPayload: TooltipPayloadEntry[] = [
  {
    graphicalItemId: 'bar-revenue',
    dataKey: 'revenue',
    name: 'revenue',
    value: 1234,
    color: '#2563eb',
    payload: { fill: '#2563eb', revenue: 1234 },
  },
];

describe('ChartTooltipContent', () => {
  it('returns null when not active', () => {
    const { container } = wrap(
      <ChartTooltipContent active={false} payload={mockPayload} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('returns null when payload is empty', () => {
    const { container } = wrap(
      <ChartTooltipContent active payload={[]} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders when active with payload', () => {
    wrap(<ChartTooltipContent active payload={mockPayload} />);
    expect(screen.getByText('1,234')).toBeTruthy();
  });

  it('shows label when provided and payload has data', () => {
    wrap(<ChartTooltipContent active payload={mockPayload} label="Jan 2024" />);
    expect(screen.getByText('Jan 2024')).toBeTruthy();
  });

  it('does not show label when hideLabel=true', () => {
    wrap(<ChartTooltipContent active payload={mockPayload} label="Jan" hideLabel />);
    expect(screen.queryByText('Jan')).toBeNull();
  });

  it('renders with indicator=dot (default)', () => {
    const { container } = wrap(
      <ChartTooltipContent active payload={mockPayload} indicator="dot" />
    );
    expect(container.firstChild).toBeTruthy();
  });

  it('renders with indicator=line', () => {
    const { container } = wrap(
      <ChartTooltipContent active payload={mockPayload} indicator="line" />
    );
    expect(container.firstChild).toBeTruthy();
  });

  it('renders with indicator=dashed', () => {
    const { container } = wrap(
      <ChartTooltipContent active payload={mockPayload} indicator="dashed" />
    );
    expect(container.firstChild).toBeTruthy();
  });

  it('does not show indicator when hideIndicator=true', () => {
    // Still renders, just no indicator box
    const { container } = wrap(
      <ChartTooltipContent active payload={mockPayload} hideIndicator />
    );
    expect(container.firstChild).toBeTruthy();
  });
});
