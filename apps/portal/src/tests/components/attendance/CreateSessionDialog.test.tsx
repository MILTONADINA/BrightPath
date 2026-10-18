import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const navigateMock = vi.fn();
const tenantTodayAsLocalDateMock = vi.hoisted(() =>
  vi.fn(() => new Date(2026, 7, 22)),
);
const localDateToCalendarDayMock = vi.hoisted(() =>
  vi.fn(() => '2026-08-22'),
);
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock, useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));

vi.mock('@/lib/date/calendar-day-value', () => ({
  tenantTodayAsLocalDate: tenantTodayAsLocalDateMock,
  localDateToCalendarDay: localDateToCalendarDayMock,
}));

vi.mock('@/lib/api/attendance', () => ({
  fetchClassSectionsForAttendance: vi.fn().mockResolvedValue([]),
  createAttendanceSession: vi.fn().mockResolvedValue({ id: 'session-1' }),
}));

// Passthrough resolver so handleSubmit reaches onSubmit (the mocked FormFields
// don't wire real values), letting us exercise the mutation's onSuccess guard.
vi.mock('@hookform/resolvers/zod', () => ({
  zodResolver: () => async (values: Record<string, unknown>) => ({
    values: { ...values, class_section_id: 'class-section-1' },
    errors: {},
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('date-fns', () => ({ format: vi.fn().mockReturnValue('2026-04-11') }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, type, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} type={type} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children, ...props }: any) => <div data-testid="form" {...props}>{children}</div>,
  FormControl: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  FormField: ({ render: renderFn, name }: any) => (
    <div data-testid={`form-field-${name}`}>
      {renderFn?.({ field: { value: '', onChange: vi.fn(), onBlur: vi.fn(), ref: vi.fn() } })}
    </div>
  ),
  FormItem: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  FormLabel: ({ children, ...props }: any) => <label {...props}>{children}</label>,
  FormMessage: ({ ...props }: any) => <div {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="select-content" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid={`select-item-${value}`} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder, ...props }: any) => <span data-testid="select-value" {...props}>{placeholder}</span>,
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ onSelect, selected, ...props }: any) => <div data-testid="calendar" {...props} />,
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children, ...props }: any) => <div data-testid="popover" {...props}>{children}</div>,
  PopoverContent: ({ children, ...props }: any) => <div data-testid="popover-content" {...props}>{children}</div>,
  PopoverTrigger: ({ children, asChild, ...props }: any) => <div data-testid="popover-trigger" {...props}>{children}</div>,
}));

import { CreateSessionDialog } from '@/components/attendance/CreateSessionDialog';
import { createAttendanceSession } from '@/lib/api/attendance';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// The mocked Button forwards type="submit"; the real submit button is the last one.
const submit = (getAllByTestId: (id: string) => HTMLElement[]) => {
  const buttons = getAllByTestId('button') as HTMLButtonElement[];
  fireEvent.click(buttons[buttons.length - 1]);
};

describe('CreateSessionDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <CreateSessionDialog open={false} onOpenChange={vi.fn()} />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open', () => {
    const { getByTestId } = wrap(
      <CreateSessionDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows dialog title', () => {
    const { getByText } = wrap(
      <CreateSessionDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Create Attendance Session')).toBeTruthy();
  });

  it('shows dialog description', () => {
    const { getByText } = wrap(
      <CreateSessionDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText(/set up a new attendance session/i)).toBeTruthy();
  });

  it('renders only fields the backend persists', () => {
    const { getByTestId, queryByTestId } = wrap(
      <CreateSessionDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByTestId('form-field-class_section_id')).toBeTruthy();
    expect(getByTestId('form-field-date')).toBeTruthy();
    expect(queryByTestId('form-field-course_id')).toBeNull();
    expect(queryByTestId('form-field-session_type')).toBeNull();
  });

  it('renders cancel and submit buttons', () => {
    const { getAllByTestId } = wrap(
      <CreateSessionDialog open={true} onOpenChange={vi.fn()} />
    );
    const buttons = getAllByTestId('button');
    expect(buttons.length).toBeGreaterThanOrEqual(2);
  });

  it('shows submit button text', () => {
    const { getByText } = wrap(
      <CreateSessionDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText(/Create & Mark Attendance/i)).toBeTruthy();
  });

  it('routes with the submitted class id and date, never the returned session id', async () => {
    navigateMock.mockClear();
    vi.mocked(createAttendanceSession).mockResolvedValueOnce({ id: 'session-1' } as never);
    const { getAllByTestId } = wrap(
      <CreateSessionDialog open={true} onOpenChange={vi.fn()} />
    );
    submit(getAllByTestId);
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith(
      '/attendance/mark/class-section-1?date=2026-08-22',
    ));
  });

  it('submits the tenant calendar day rather than formatting the browser instant', async () => {
    vi.mocked(createAttendanceSession).mockClear();
    tenantTodayAsLocalDateMock.mockClear();
    localDateToCalendarDayMock.mockClear();
    const { getAllByTestId } = wrap(
      <CreateSessionDialog open={true} onOpenChange={vi.fn()} />
    );
    submit(getAllByTestId);

    await waitFor(() => expect(createAttendanceSession).toHaveBeenCalled());
    expect(tenantTodayAsLocalDateMock).toHaveBeenCalledWith('Africa/Nairobi');
    expect(localDateToCalendarDayMock).toHaveBeenCalled();
    expect(createAttendanceSession).toHaveBeenCalledWith(
      { class_section_id: 'class-section-1', date: '2026-08-22' },
    );
  });

  it('does NOT navigate when a malformed success response has no session id', async () => {
    navigateMock.mockClear();
    const onOpenChange = vi.fn();
    // An id-less response must skip navigation rather than routing to undefined.
    vi.mocked(createAttendanceSession).mockResolvedValueOnce({} as never);
    const { getAllByTestId } = wrap(
      <CreateSessionDialog open={true} onOpenChange={onOpenChange} />
    );
    submit(getAllByTestId);
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(navigateMock).not.toHaveBeenCalled();
  });
});
