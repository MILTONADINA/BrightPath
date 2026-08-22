import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  appointPrefect: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  students: [
    { id: 'stu-1', first_name: 'Asha', last_name: 'Otieno' },
    { id: 'stu-2', first_name: 'Brian', last_name: 'Mwangi' },
  ] as any[],
  studentsLoading: false,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'user-1', tenant_id: 't1' } }),
}));

vi.mock('@/hooks/queries/useStudents', () => ({
  useStudents: () => ({ data: h.students, isLoading: h.studentsLoading }),
}));

vi.mock('@/lib/api/institution', () => ({
  appointPrefect: h.appointPrefect,
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('sonner', () => ({
  toast: { success: h.toastSuccess, error: h.toastError },
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));
vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />,
}));
vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));
vi.mock('@/components/ui/select', () => ({
  // Render a native select so onValueChange can be driven from the test.
  Select: ({ children, value, onValueChange }: any) => (
    <select data-testid="native-select" value={value} onChange={(e) => onValueChange?.(e.target.value)}>
      <option value="" />
      {children}
    </select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: () => null,
  SelectValue: () => null,
}));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));

import { PrefectAppointDialog } from '@/pages/primary/PrefectAppointDialog';

const positions = [{ title: 'Head Boy' }, { title: 'Head Girl' }];

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement, qc = makeQc()) => ({
  qc,
  ...render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>),
});

describe('PrefectAppointDialog', () => {
  beforeEach(() => {
    h.appointPrefect.mockReset();
    h.toastSuccess.mockReset();
    h.toastError.mockReset();
    h.studentsLoading = false;
    h.students = [
      { id: 'stu-1', first_name: 'Asha', last_name: 'Otieno' },
      { id: 'stu-2', first_name: 'Brian', last_name: 'Mwangi' },
    ];
    h.appointPrefect.mockResolvedValue({ id: 'pref-1' });
  });

  afterEach(() => vi.useRealTimers());

  it('renders the REAL student roster, not hardcoded mock names', () => {
    const { getByText, queryByText } = wrap(
      <PrefectAppointDialog open onOpenChange={vi.fn()} positions={positions} academicYearId="ay-1" />
    );
    expect(getByText('Asha Otieno')).toBeTruthy();
    expect(getByText('Brian Mwangi')).toBeTruthy();
    expect(queryByText('John Kamau')).toBeNull();
    expect(queryByText('Jane Wanjiku')).toBeNull();
  });

  it('defaults prefect_board.appointed_date to the tenant day (INV-TIME-001)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    const { getAllByTestId } = wrap(
      <PrefectAppointDialog open onOpenChange={vi.fn()} positions={positions} academicYearId="ay-1" />
    );
    const dateInput = getAllByTestId('input').find((node) => node.getAttribute('type') === 'date');
    expect(dateInput).toHaveValue('2026-08-22');
  });

  it('shows a "No students found" option when roster is empty', () => {
    h.students = [];
    const { getByText } = wrap(
      <PrefectAppointDialog open onOpenChange={vi.fn()} positions={positions} academicYearId="ay-1" />
    );
    expect(getByText('No students found')).toBeTruthy();
  });

  it('blocks appoint with no student/position selected (error toast, no API call)', () => {
    const { getByText } = wrap(
      <PrefectAppointDialog open onOpenChange={vi.fn()} positions={positions} academicYearId="ay-1" />
    );
    fireEvent.click(getByText('Appoint Prefect'));
    expect(h.appointPrefect).not.toHaveBeenCalled();
    expect(h.toastError).toHaveBeenCalled();
  });

  it('blocks appoint when no active academic year', () => {
    const { getByText, getAllByTestId } = wrap(
      <PrefectAppointDialog open onOpenChange={vi.fn()} positions={positions} academicYearId={undefined} />
    );
    const selects = getAllByTestId('native-select');
    fireEvent.change(selects[0], { target: { value: 'stu-1' } });
    fireEvent.change(selects[1], { target: { value: 'Head Boy' } });
    fireEvent.click(getByText('Appoint Prefect'));
    expect(h.appointPrefect).not.toHaveBeenCalled();
    expect(h.toastError).toHaveBeenCalledWith('No active academic year configured');
  });

  it('appoints with the selected student/position, closes + invalidates on success', async () => {
    const onOpenChange = vi.fn();
    const qc = makeQc();
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
    const { getByText, getAllByTestId } = wrap(
      <PrefectAppointDialog open onOpenChange={onOpenChange} positions={positions} academicYearId="ay-1" />,
      qc,
    );
    const selects = getAllByTestId('native-select');
    fireEvent.change(selects[0], { target: { value: 'stu-2' } });
    fireEvent.change(selects[1], { target: { value: 'Head Boy' } });
    fireEvent.click(getByText('Appoint Prefect'));

    await waitFor(() => expect(h.appointPrefect).toHaveBeenCalledTimes(1));
    expect(h.appointPrefect).toHaveBeenCalledWith(
      expect.objectContaining({
        student_id: 'stu-2',
        position: 'Head Boy',
        academic_year_id: 'ay-1',
        appointed_by: 'user-1',
        is_active: true,
      }),
    );
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['prefects'] });
    expect(h.toastSuccess).toHaveBeenCalled();
  });

  it('surfaces an error toast when appoint fails', async () => {
    h.appointPrefect.mockRejectedValueOnce(new Error('nope'));
    const { getByText, getAllByTestId } = wrap(
      <PrefectAppointDialog open onOpenChange={vi.fn()} positions={positions} academicYearId="ay-1" />
    );
    const selects = getAllByTestId('native-select');
    fireEvent.change(selects[0], { target: { value: 'stu-1' } });
    fireEvent.change(selects[1], { target: { value: 'Head Girl' } });
    fireEvent.click(getByText('Appoint Prefect'));
    await waitFor(() => expect(h.toastError).toHaveBeenCalled());
  });
});
