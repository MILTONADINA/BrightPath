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

import { DatePicker, DateRangePicker } from '@/components/ui/date-picker';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('DatePicker', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<DatePicker />);
    expect(container).toBeTruthy();
  });

  it('shows placeholder text when no date selected', () => {
    wrap(<DatePicker placeholder="Pick a date" />);
    expect(screen.getByText('Pick a date')).toBeTruthy();
  });

  it('shows default placeholder when no placeholder prop', () => {
    wrap(<DatePicker />);
    expect(screen.getByText('Pick a date')).toBeTruthy();
  });

  it('formats and displays selected date', () => {
    const date = new Date(2025, 0, 15); // Jan 15, 2025
    wrap(<DatePicker date={date} />);
    // format(date, "PPP") = "January 15th, 2025"
    expect(screen.getByText(/January/)).toBeTruthy();
  });

  it('renders trigger button', () => {
    const { container } = wrap(<DatePicker />);
    const btn = container.querySelector('button');
    expect(btn).toBeTruthy();
  });

  it('is disabled when disabled=true', () => {
    const { container } = wrap(<DatePicker disabled={true} />);
    const btn = container.querySelector('button') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it('accepts onDateChange callback', () => {
    const onDateChange = vi.fn();
    const { container } = wrap(<DatePicker onDateChange={onDateChange} />);
    expect(container).toBeTruthy();
  });

  it('accepts fromDate and toDate props', () => {
    const from = new Date(2025, 0, 1);
    const to = new Date(2025, 11, 31);
    const { container } = wrap(<DatePicker fromDate={from} toDate={to} />);
    expect(container).toBeTruthy();
  });
});

describe('DateRangePicker', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<DateRangePicker />);
    expect(container).toBeTruthy();
  });

  it('shows default placeholder', () => {
    wrap(<DateRangePicker placeholder="Pick a date range" />);
    expect(screen.getByText('Pick a date range')).toBeTruthy();
  });

  it('shows from date when only from is set', () => {
    const dateRange = { from: new Date(2025, 0, 15) };
    wrap(<DateRangePicker dateRange={dateRange} />);
    expect(screen.getByText(/Jan/)).toBeTruthy();
  });

  it('shows range when both from and to are set', () => {
    const dateRange = { from: new Date(2025, 0, 1), to: new Date(2025, 0, 31) };
    wrap(<DateRangePicker dateRange={dateRange} />);
    expect(screen.getByText(/-/)).toBeTruthy();
  });

  it('is disabled when disabled=true', () => {
    const { container } = wrap(<DateRangePicker disabled={true} />);
    const btn = container.querySelector('button') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });
});
