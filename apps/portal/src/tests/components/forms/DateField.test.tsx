import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

type CalendarProps = { selected?: Date; onSelect?: (d: Date | undefined) => void; disabled: (d: Date) => boolean };
const cal = vi.hoisted(() => ({ props: vi.fn() }));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => <label htmlFor={htmlFor}>{children}</label>,
}));
vi.mock('@/components/ui/calendar', () => ({
  Calendar: (props: CalendarProps) => {
    cal.props(props);
    return <div data-testid="calendar" />;
  },
}));
vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PopoverContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PopoverTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import { DateField } from '@/components/forms/DateField';

const lastCalendarProps = (): CalendarProps => {
  const calls = cal.props.mock.calls;
  return calls[calls.length - 1][0] as CalendarProps;
};

describe('DateField', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 5, 15, 10));
    cal.props.mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('names the trigger by its label, marks required fields and shows the placeholder when empty', () => {
    render(<DateField id="dob" label="Date of birth" required />);
    const trigger = screen.getByRole('button', { name: 'Date of birth*' });
    expect(trigger).toHaveTextContent('Pick a date');
    expect(trigger).toHaveAttribute('id', 'dob');
    expect(screen.getByText('Date of birth').closest('label')).toHaveTextContent('Date of birth*');
    expect(trigger).toHaveAttribute('aria-invalid', 'false');
  });

  it('shows the selected value formatted and hands value/onChange to the calendar', () => {
    const onChange = vi.fn();
    const value = new Date(2026, 0, 5);
    render(<DateField id="start" label="Start" value={value} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Start' })).toHaveTextContent('January 5th, 2026');
    expect(lastCalendarProps().selected).toBe(value);
    expect(lastCalendarProps().onSelect).toBe(onChange);
  });

  it('wires an error to the trigger (aria-invalid + aria-describedby) and hides the hint', () => {
    render(<DateField id="due" label="Due" error="Required" hint="Any weekday" />);
    const trigger = screen.getByRole('button', { name: 'Due' });
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(trigger).toHaveAttribute('aria-describedby', 'due-error');
    expect(screen.getByText('Required')).toHaveAttribute('id', 'due-error');
    expect(screen.queryByText('Any weekday')).toBeNull();
  });

  it('disables past days with disablePast and future days with disableFuture', () => {
    const yesterday = new Date(2026, 5, 14);
    const tomorrow = new Date(2026, 5, 16);
    const { unmount } = render(<DateField label="Event" disablePast />);
    expect(lastCalendarProps().disabled(yesterday)).toBe(true);
    expect(lastCalendarProps().disabled(tomorrow)).toBe(false);
    unmount();
    render(<DateField label="Birthday" disableFuture />);
    expect(lastCalendarProps().disabled(tomorrow)).toBe(true);
    expect(lastCalendarProps().disabled(yesterday)).toBe(false);
  });
});
