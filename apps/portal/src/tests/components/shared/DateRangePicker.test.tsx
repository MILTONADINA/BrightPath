import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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

vi.mock('date-fns', () => ({
  format: vi.fn((date: Date, fmt: string) => {
    // Simplified format: return ISO string portion based on format
    if (fmt === 'LLL dd, y') {
      return date.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
    }
    return date.toISOString().split('T')[0];
  }),
}));

vi.mock('react-day-picker', () => ({
  DateRange: {} as any,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, id, variant, ...props }: any) => (
    <button id={id} onClick={onClick} data-variant={variant} data-testid="date-button" {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ onSelect, selected, mode, numberOfMonths, defaultMonth }: any) => (
    <div data-testid="calendar" data-mode={mode} data-months={numberOfMonths}>
      <button
        data-testid="select-range-btn"
        onClick={() => onSelect?.({ from: new Date('2026-01-01'), to: new Date('2026-01-31') })}
      >
        Select Jan Range
      </button>
      <button
        data-testid="select-from-only-btn"
        onClick={() => onSelect?.({ from: new Date('2026-02-01'), to: undefined })}
      >
        Select From Only
      </button>
      <button
        data-testid="clear-range-btn"
        onClick={() => onSelect?.(undefined)}
      >
        Clear
      </button>
    </div>
  ),
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <div data-testid="popover">{children}</div>,
  PopoverTrigger: ({ children, asChild }: any) => {
    if (asChild && React.isValidElement(children)) {
      return React.cloneElement(children as any);
    }
    return <div data-testid="popover-trigger">{children}</div>;
  },
  PopoverContent: ({ children, align, ...props }: any) => (
    <div data-testid="popover-content" data-align={align} {...props}>{children}</div>
  ),
}));

import { DateRangePicker } from '@/components/shared/DateRangePicker';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('DateRangePicker', () => {
  it('renders the popover', () => {
    wrap(<DateRangePicker onChange={vi.fn()} />);
    expect(screen.getByTestId('popover')).toBeTruthy();
  });

  it('renders the trigger button', () => {
    wrap(<DateRangePicker onChange={vi.fn()} />);
    expect(screen.getByTestId('date-button')).toBeTruthy();
  });

  it('shows Pick a date range when no value', () => {
    wrap(<DateRangePicker onChange={vi.fn()} />);
    expect(screen.getByText('Pick a date range')).toBeTruthy();
  });

  it('shows formatted date range when from and to provided', () => {
    const value = { from: new Date('2026-01-01'), to: new Date('2026-01-31') };
    wrap(<DateRangePicker value={value} onChange={vi.fn()} />);
    // Should show both dates separated by dash
    const btn = screen.getByTestId('date-button');
    expect(btn.textContent).toContain('-');
  });

  it('shows only from date when to is undefined', () => {
    const value = { from: new Date('2026-02-01'), to: undefined };
    wrap(<DateRangePicker value={value} onChange={vi.fn()} />);
    const btn = screen.getByTestId('date-button');
    expect(btn.textContent).not.toContain('Pick a date range');
  });

  it('renders the calendar inside popover content', () => {
    wrap(<DateRangePicker onChange={vi.fn()} />);
    expect(screen.getByTestId('calendar')).toBeTruthy();
  });

  it('calendar uses range mode', () => {
    wrap(<DateRangePicker onChange={vi.fn()} />);
    expect(screen.getByTestId('calendar').getAttribute('data-mode')).toBe('range');
  });

  it('calendar has 2 months', () => {
    wrap(<DateRangePicker onChange={vi.fn()} />);
    expect(screen.getByTestId('calendar').getAttribute('data-months')).toBe('2');
  });

  it('calls onChange when range selected', () => {
    const onChange = vi.fn();
    wrap(<DateRangePicker onChange={onChange} />);
    fireEvent.click(screen.getByTestId('select-range-btn'));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ from: expect.any(Date), to: expect.any(Date) })
    );
  });

  it('calls onChange with undefined when cleared', () => {
    const onChange = vi.fn();
    wrap(<DateRangePicker onChange={onChange} />);
    fireEvent.click(screen.getByTestId('clear-range-btn'));
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it('updates displayed date after selection', () => {
    const onChange = vi.fn();
    wrap(<DateRangePicker onChange={onChange} />);
    fireEvent.click(screen.getByTestId('select-range-btn'));
    const btn = screen.getByTestId('date-button');
    // After selecting Jan range, should no longer show "Pick a date range"
    expect(btn.textContent).not.toContain('Pick a date range');
  });

  it('popover content has start align', () => {
    wrap(<DateRangePicker onChange={vi.fn()} />);
    expect(screen.getByTestId('popover-content').getAttribute('data-align')).toBe('start');
  });

  it('calls onChange with from-only range', () => {
    const onChange = vi.fn();
    wrap(<DateRangePicker onChange={onChange} />);
    fireEvent.click(screen.getByTestId('select-from-only-btn'));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ from: expect.any(Date), to: undefined })
    );
  });

  it('applies className to container', () => {
    wrap(<DateRangePicker onChange={vi.fn()} className="custom-class" />);
    expect(screen.getByTestId('popover').closest('.custom-class') || document.querySelector('.custom-class')).toBeTruthy();
  });
});
