import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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
  // The calendar opens on the current month, so pin "today" to January 2025.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2025, 0, 15, 12));
  });
  afterEach(() => {
    vi.useRealTimers();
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

  it('opens the calendar from the trigger and reports the clicked day through onDateChange', () => {
    const onDateChange = vi.fn();
    wrap(<DatePicker date={new Date(2025, 0, 15)} onDateChange={onDateChange} />);
    fireEvent.click(screen.getByRole('button', { name: /January 15th, 2025/ }));
    fireEvent.click(screen.getByRole('gridcell', { name: '20' }));
    expect(onDateChange).toHaveBeenCalledTimes(1);
    const picked: unknown = onDateChange.mock.calls[0][0];
    expect(picked).toEqual(new Date(2025, 0, 20));
  });

  it('disables calendar days outside the fromDate..toDate window', () => {
    wrap(<DatePicker date={new Date(2025, 0, 15)} fromDate={new Date(2025, 0, 10)} toDate={new Date(2025, 0, 20)} />);
    fireEvent.click(screen.getByRole('button', { name: /January 15th, 2025/ }));
    expect(screen.getByRole('gridcell', { name: '5' })).toBeDisabled();
    expect(screen.getByRole('gridcell', { name: '25' })).toBeDisabled();
    expect(screen.getByRole('gridcell', { name: '12' })).toBeEnabled();
  });
});

describe('DateRangePicker', () => {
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
