import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

// Mock MUI icons
vi.mock('@mui/icons-material/CalendarToday', () => ({
  default: () => React.createElement('span', { 'data-testid': 'calendar-today-icon' }),
}));

// Mock date-fns
vi.mock('date-fns', () => ({
  format: (_date: any, _fmt: string) => 'April 11, 2026',
}));

// Mock UI components
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) =>
    React.createElement('button', { onClick, ...props }, children),
}));
vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) =>
    React.createElement('label', props, children),
}));
vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ onSelect }: any) =>
    React.createElement('div', { 'data-testid': 'date-calendar' },
      React.createElement('button', { onClick: () => onSelect?.(new Date('2026-04-11')) }, 'Pick')
    ),
}));
vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) =>
    React.createElement('div', { 'data-testid': 'popover' }, children),
  PopoverTrigger: ({ children, asChild }: any) =>
    React.createElement('div', { 'data-testid': 'popover-trigger' }, children),
  PopoverContent: ({ children }: any) =>
    React.createElement('div', { 'data-testid': 'popover-content' }, children),
}));

import { EventDatePickers } from '@/components/calendar/EventDatePickers';
import { createDefaultEventFormData, EventFormData } from '@/components/calendar/calendarEventTypes';

const defaultFormData: EventFormData = {
  ...createDefaultEventFormData('UTC', new Date('2026-04-11T12:00:00Z')),
  start_date: new Date('2026-04-11'),
  end_date: new Date('2026-04-15'),
};

const wrap = (formData = defaultFormData, onFormDataChange = vi.fn()) =>
  render(
    React.createElement(EventDatePickers, { formData, onFormDataChange })
  );

describe('EventDatePickers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    const { container } = wrap();
    expect(container).toBeTruthy();
  });

  it('renders Start Date label', () => {
    wrap();
    expect(screen.getByText('Start Date')).toBeInTheDocument();
  });

  it('renders End Date label', () => {
    wrap();
    expect(screen.getByText('End Date')).toBeInTheDocument();
  });

  it('renders two popover triggers', () => {
    wrap();
    expect(screen.getAllByTestId('popover-trigger')).toHaveLength(2);
  });

  it('renders formatted start date in button', () => {
    wrap();
    const dateTexts = screen.getAllByText('April 11, 2026');
    expect(dateTexts.length).toBeGreaterThan(0);
  });

  it('renders calendar icon(s)', () => {
    wrap();
    expect(screen.getAllByTestId('calendar-today-icon').length).toBeGreaterThan(0);
  });

  it('renders date calendar components inside popovers', () => {
    wrap();
    expect(screen.getAllByTestId('date-calendar')).toHaveLength(2);
  });

  it('shows "Pick a date" when no start_date is set', () => {
    const noDate = {
      ...createDefaultEventFormData(undefined),
      start_date: null,
      end_date: null,
    };
    render(React.createElement(EventDatePickers, { formData: noDate, onFormDataChange: vi.fn() }));
    expect(screen.getAllByText('Pick a date')).toHaveLength(2);
  });

  it('calls onFormDataChange when start date is selected', () => {
    const onChange = vi.fn();
    render(React.createElement(EventDatePickers, { formData: defaultFormData, onFormDataChange: onChange }));
    // Click the first "Pick" button inside the first calendar mock
    const pickButtons = screen.getAllByText('Pick');
    pickButtons[0].click();
    expect(onChange).toHaveBeenCalled();
  });

  it('calls onFormDataChange with updated start_date', () => {
    const onChange = vi.fn();
    render(React.createElement(EventDatePickers, { formData: defaultFormData, onFormDataChange: onChange }));
    const pickButtons = screen.getAllByText('Pick');
    pickButtons[0].click();
    const call = onChange.mock.calls[0][0];
    expect(call).toHaveProperty('start_date');
  });

  it('renders two popovers (one per date picker)', () => {
    wrap();
    expect(screen.getAllByTestId('popover')).toHaveLength(2);
  });
});
