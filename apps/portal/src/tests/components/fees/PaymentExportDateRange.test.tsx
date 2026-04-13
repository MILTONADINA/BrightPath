import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('date-fns', () => ({
  format: (_date: Date, _fmt: string) => 'Mar 1, 2026',
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant }: any) => (
    <button onClick={onClick} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ onSelect, selected }: any) => (
    <div data-testid="calendar">
      <button onClick={() => onSelect && onSelect(new Date('2026-03-01'))}>Pick Date</button>
    </div>
  ),
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <div>{children}</div>,
  PopoverContent: ({ children }: any) => <div data-testid="popover-content">{children}</div>,
  PopoverTrigger: ({ children }: any) => <div data-testid="popover-trigger">{children}</div>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/CalendarToday', () => ({
  default: () => <span data-testid="calendar-today-icon" />,
}));

import { PaymentExportDateRange } from '@/components/fees/PaymentExportDateRange';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const defaultProps = {
  startDate: undefined,
  endDate: undefined,
  onStartDateChange: vi.fn(),
  onEndDateChange: vi.fn(),
  validationError: null,
};

describe('PaymentExportDateRange', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<PaymentExportDateRange {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Date Range heading', () => {
    wrap(<PaymentExportDateRange {...defaultProps} />);
    expect(screen.getByText('Date Range')).toBeInTheDocument();
  });

  it('shows "Filter payments by date" description', () => {
    wrap(<PaymentExportDateRange {...defaultProps} />);
    expect(screen.getByText('Filter payments by date')).toBeInTheDocument();
  });

  it('shows Start Date label', () => {
    wrap(<PaymentExportDateRange {...defaultProps} />);
    expect(screen.getByText('Start Date')).toBeInTheDocument();
  });

  it('shows End Date label', () => {
    wrap(<PaymentExportDateRange {...defaultProps} />);
    expect(screen.getByText('End Date')).toBeInTheDocument();
  });

  it('shows "Select date" placeholder when no date selected', () => {
    wrap(<PaymentExportDateRange {...defaultProps} />);
    expect(screen.getAllByText('Select date').length).toBeGreaterThanOrEqual(2);
  });

  it('shows formatted date when startDate is provided', () => {
    wrap(<PaymentExportDateRange {...defaultProps} startDate={new Date('2026-03-01')} />);
    expect(screen.getByText('Mar 1, 2026')).toBeInTheDocument();
  });

  it('shows formatted date when endDate is provided', () => {
    wrap(
      <PaymentExportDateRange
        {...defaultProps}
        startDate={new Date('2026-03-01')}
        endDate={new Date('2026-03-31')}
      />
    );
    expect(screen.getAllByText('Mar 1, 2026').length).toBeGreaterThanOrEqual(1);
  });

  it('shows validation error when provided', () => {
    wrap(<PaymentExportDateRange {...defaultProps} validationError="Start date must be before end date" />);
    expect(screen.getByText('Start date must be before end date')).toBeInTheDocument();
  });

  it('does not show validation error when null', () => {
    wrap(<PaymentExportDateRange {...defaultProps} validationError={null} />);
    expect(screen.queryByText('Start date must be before end date')).not.toBeInTheDocument();
  });

  it('renders calendar icons', () => {
    wrap(<PaymentExportDateRange {...defaultProps} />);
    expect(screen.getAllByTestId('calendar-today-icon').length).toBeGreaterThanOrEqual(2);
  });

  it('renders popover triggers for date pickers', () => {
    wrap(<PaymentExportDateRange {...defaultProps} />);
    expect(screen.getAllByTestId('popover-trigger').length).toBeGreaterThanOrEqual(2);
  });

  it('calls onStartDateChange when date is picked', () => {
    const onStartDateChange = vi.fn();
    wrap(
      <PaymentExportDateRange {...defaultProps} onStartDateChange={onStartDateChange} />
    );
    const pickButtons = screen.getAllByText('Pick Date');
    fireEvent.click(pickButtons[0]);
    expect(onStartDateChange).toHaveBeenCalled();
  });
});
