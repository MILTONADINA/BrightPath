/**
 * Tests for PoliciesTabPanels components
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';
import type { UseFormReturn } from 'react-hook-form';

// ── UI mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'card' }, children),
  CardContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardDescription: ({ children }: { children: React.ReactNode }) => React.createElement('p', {}, children),
  CardHeader: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h3', {}, children),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) =>
    React.createElement('input', { ...props }),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) =>
    React.createElement('label', { htmlFor }, children),
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, id }: { checked?: boolean; onCheckedChange?: (v: boolean) => void; id?: string }) =>
    React.createElement('input', {
      type: 'checkbox',
      id,
      checked,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => onCheckedChange?.(e.target.checked),
      'data-testid': `checkbox-${id}`,
    }),
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, id }: { checked: boolean; onCheckedChange: (v: boolean) => void; id?: string }) =>
    React.createElement('input', {
      type: 'checkbox',
      id,
      role: 'switch',
      checked,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => onCheckedChange(e.target.checked),
      'data-testid': `switch-${id}`,
    }),
}));

import {
  GradingTabPanel,
  AttendanceTabPanel,
  FeesTabPanel,
  NotificationsTabPanel,
} from '@/components/onboarding/steps/PoliciesTabPanels';

interface PoliciesForm {
  gradingSystems: ('percentage' | 'letter' | 'points')[];
  passingGrade: number;
  attendanceGracePeriod: number;
  lateArrivalThreshold: number;
  feeReminderDays: number[];
  notifyParentsGrades: boolean;
  notifyParentsAttendance: boolean;
  notifyParentsFees: boolean;
}

const makeForm = (overrides: Partial<PoliciesForm> = {}): { form: UseFormReturn<PoliciesForm>; formValues: PoliciesForm } => {
  const setValue = vi.fn();
  const formValues: PoliciesForm = {
    gradingSystems: ['percentage'],
    passingGrade: 50,
    attendanceGracePeriod: 10,
    lateArrivalThreshold: 15,
    feeReminderDays: [7, 3, 1],
    notifyParentsGrades: true,
    notifyParentsAttendance: true,
    notifyParentsFees: true,
    ...overrides,
  };
  const form = {
    register: (name: string) => ({
      name,
      ref: vi.fn(),
      onChange: vi.fn(),
      onBlur: vi.fn(),
    }),
    setValue,
    watch: vi.fn().mockReturnValue(undefined),
    formState: { errors: {} },
  } as unknown as UseFormReturn<PoliciesForm>;
  return { form, formValues };
};

describe('GradingTabPanel', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const render_ = (formOverrides = {}) => {
    const { form, formValues } = makeForm(formOverrides);
    return render(
      React.createElement(
        MuiThemeProvider, { theme: lightTheme },
        React.createElement(QueryClientProvider, { client: queryClient },
          React.createElement(MemoryRouter, null,
            React.createElement(GradingTabPanel, { form, formValues }),
          ),
        ),
      ),
    );
  };

  it('renders Grading System title', () => {
    render_();
    expect(screen.getByText('Grading System')).toBeTruthy();
  });

  it('renders Percentage checkbox', () => {
    render_();
    expect(screen.getByTestId('checkbox-grading-percentage')).toBeTruthy();
  });

  it('renders Letter Grades checkbox', () => {
    render_();
    expect(screen.getByTestId('checkbox-grading-letter')).toBeTruthy();
  });

  it('renders Points-Based checkbox', () => {
    render_();
    expect(screen.getByTestId('checkbox-grading-points')).toBeTruthy();
  });

  it('percentage checkbox is checked when in gradingSystems', () => {
    render_({ gradingSystems: ['percentage'] });
    const cb = screen.getByTestId('checkbox-grading-percentage') as HTMLInputElement;
    expect(cb.checked).toBe(true);
  });

  it('letter checkbox is unchecked when not in gradingSystems', () => {
    render_({ gradingSystems: ['percentage'] });
    const cb = screen.getByTestId('checkbox-grading-letter') as HTMLInputElement;
    expect(cb.checked).toBe(false);
  });

  it('renders Passing Grade input', () => {
    render_();
    expect(screen.getByLabelText('Passing Grade (%)')).toBeTruthy();
  });

  it('marks the unwritten passing-grade policy unavailable during onboarding', () => {
    render_();
    expect(screen.getByLabelText('Passing Grade (%)')).toBeDisabled();
    expect(
      screen.getByText(
        'Passing-grade policy is not written by onboarding yet. Configure it after setup.',
      ),
    ).toBeTruthy();
  });
});

describe('AttendanceTabPanel', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const render_ = () => {
    const { form, formValues } = makeForm();
    return render(
      React.createElement(
        MuiThemeProvider, { theme: lightTheme },
        React.createElement(QueryClientProvider, { client: queryClient },
          React.createElement(MemoryRouter, null,
            React.createElement(AttendanceTabPanel, { form, formValues }),
          ),
        ),
      ),
    );
  };

  it('renders Attendance Rules title', () => {
    render_();
    expect(screen.getByText('Attendance Rules')).toBeTruthy();
  });

  it('renders Grace Period input', () => {
    render_();
    expect(screen.getByLabelText('Grace Period (minutes)')).toBeTruthy();
  });

  it('renders Late Arrival Threshold input', () => {
    render_();
    expect(screen.getByLabelText('Late Arrival Threshold (minutes)')).toBeTruthy();
  });
});

describe('FeesTabPanel', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const render_ = () => {
    const { form, formValues } = makeForm();
    return render(
      React.createElement(
        MuiThemeProvider, { theme: lightTheme },
        React.createElement(QueryClientProvider, { client: queryClient },
          React.createElement(MemoryRouter, null,
            React.createElement(FeesTabPanel, { form, formValues }),
          ),
        ),
      ),
    );
  };

  it('renders Fee Collection title', () => {
    render_();
    expect(screen.getByText('Fee Collection')).toBeTruthy();
  });

  it('renders Automatic Reminders label', () => {
    render_();
    expect(screen.getByText('Automatic Reminders')).toBeTruthy();
  });

  it('renders fee reminder days as comma separated string', () => {
    render_();
    const input = screen.getByPlaceholderText('7, 3, 1') as HTMLInputElement;
    expect(input.value).toBe('7, 3, 1');
  });
});

describe('NotificationsTabPanel', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const render_ = (formOverrides = {}) => {
    const { form, formValues } = makeForm(formOverrides);
    return render(
      React.createElement(
        MuiThemeProvider, { theme: lightTheme },
        React.createElement(QueryClientProvider, { client: queryClient },
          React.createElement(MemoryRouter, null,
            React.createElement(NotificationsTabPanel, { form, formValues }),
          ),
        ),
      ),
    );
  };

  it('renders Parent Notifications title', () => {
    render_();
    expect(screen.getByText('Parent Notifications')).toBeTruthy();
  });

  it('renders Grade Updates switch', () => {
    render_();
    expect(screen.getByTestId('switch-notifyParentsGrades')).toBeTruthy();
  });

  it('renders Attendance Issues switch', () => {
    render_();
    expect(screen.getByTestId('switch-notifyParentsAttendance')).toBeTruthy();
  });

  it('renders Fee Reminders switch', () => {
    render_();
    expect(screen.getByTestId('switch-notifyParentsFees')).toBeTruthy();
  });

  it('grade updates switch is checked when notifyParentsGrades=true', () => {
    render_({ notifyParentsGrades: true });
    const sw = screen.getByTestId('switch-notifyParentsGrades') as HTMLInputElement;
    expect(sw.checked).toBe(true);
  });

  it('grade updates switch is unchecked when notifyParentsGrades=false', () => {
    render_({ notifyParentsGrades: false });
    const sw = screen.getByTestId('switch-notifyParentsGrades') as HTMLInputElement;
    expect(sw.checked).toBe(false);
  });
});
