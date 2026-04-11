import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useNetworkAnalyticsPage', () => ({
  useNetworkAnalyticsPage: () => ({
    dateRange: { start: '2026-01-01', end: '2026-04-11' },
    setDateRange: vi.fn(),
    schools: [{ id: 's1', name: 'Test School' }],
    schoolComparison: [],
    aggregatedReport: undefined,
    sharedResources: [],
    isLoading: false,
    resourcesLoading: false,
  }),
}));

vi.mock('@/components/owner/ExcelExportButton', () => ({
  exportNetworkData: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ onChange, value, type, ...p }: any) => <input onChange={onChange} value={value ?? ''} type={type} {...p} />,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...p }: any) => <div data-testid="tabs" {...p}>{children}</div>,
  TabsList: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  TabsTrigger: ({ children, value, ...p }: any) => <button data-value={value} {...p}>{children}</button>,
}));

vi.mock('@/pages/owner/NetworkAnalyticsTabs', () => ({
  ComparisonTab: ({ isLoading }: any) => <div data-testid="comparison-tab">ComparisonTab {isLoading ? 'loading' : 'ready'}</div>,
  AggregatedTab: ({ isLoading }: any) => <div data-testid="aggregated-tab">AggregatedTab {isLoading ? 'loading' : 'ready'}</div>,
  ResourcesTab: ({ resourcesLoading }: any) => <div data-testid="resources-tab">ResourcesTab {resourcesLoading ? 'loading' : 'ready'}</div>,
}));

import NetworkAnalytics from '@/pages/owner/NetworkAnalytics';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('NetworkAnalytics (owner)', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<NetworkAnalytics />);
    expect(container).toBeTruthy();
  });

  it('renders the page heading', () => {
    wrap(<NetworkAnalytics />);
    expect(screen.getByText('Network Analytics')).toBeTruthy();
  });

  it('renders the description text', () => {
    wrap(<NetworkAnalytics />);
    expect(screen.getByText('Inter-school comparison, aggregated reporting, and shared resources')).toBeTruthy();
  });

  it('renders all three tab triggers', () => {
    wrap(<NetworkAnalytics />);
    expect(screen.getByText('Inter-School Comparison')).toBeTruthy();
    expect(screen.getByText('Aggregated Report')).toBeTruthy();
    expect(screen.getByText('Shared Resources')).toBeTruthy();
  });

  it('renders ComparisonTab', () => {
    wrap(<NetworkAnalytics />);
    expect(screen.getByTestId('comparison-tab')).toBeTruthy();
  });

  it('renders AggregatedTab', () => {
    wrap(<NetworkAnalytics />);
    expect(screen.getByTestId('aggregated-tab')).toBeTruthy();
  });

  it('renders ResourcesTab', () => {
    wrap(<NetworkAnalytics />);
    expect(screen.getByTestId('resources-tab')).toBeTruthy();
  });

  it('renders date range inputs', () => {
    wrap(<NetworkAnalytics />);
    const dateInputs = screen.getAllByDisplayValue(/2026/);
    expect(dateInputs.length).toBeGreaterThanOrEqual(2);
  });
});
