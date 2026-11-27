import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const createMutate = vi.fn().mockResolvedValue({ id: 'e1' });
const updateMutate = vi.fn().mockResolvedValue({ id: 'e1' });
const teacherQuery = vi.hoisted(() => ({
  data: [{ id: 's1', user_id: 'teacher-uuid', staff_number: 'T001', profiles: { full_name: 'Jane Doe' } }],
  isLoading: false,
  isError: false,
  error: null as Error | null,
  refetch: vi.fn(),
}));
const teacherSearches = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useTimetable', () => ({
  useCreateTimetableSlot: () => ({ mutateAsync: createMutate, isPending: false }),
  useUpdateTimetableSlot: () => ({ mutateAsync: updateMutate, isPending: false }),
}));

vi.mock('@/hooks/useScheduleCreator', () => ({
  useActiveTimetable: () => ({ data: { id: 'tt-active' } }),
  useScheduleTeachers: (search: string) => {
    teacherSearches(search);
    return teacherQuery;
  },
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => ({ data: [{ id: 'cs1', name: 'Form 1A' }] }),
  useCourses: () => ({ data: [{ id: 'c1', code: 'MATH', name: 'Mathematics' }] }),
}));

vi.mock('@/types/timetable', () => ({
  DAYS_OF_WEEK: [
    { value: 'monday', label: 'Monday' },
    { value: 'tuesday', label: 'Tuesday' },
  ],
  STANDARD_PERIODS: [
    { label: 'Period 1', start_time: '08:00', end_time: '08:45' },
  ],
}));

vi.mock('@mui/icons-material/Error', () => ({ default: () => <span>err</span> }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, type, disabled, onClick }: any) => (
    <button type={type} disabled={disabled} onClick={onClick}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

// Provide onValueChange to each SelectItem so tests can drive form state by
// clicking an item (real Radix Select internals are not exercised here).
vi.mock('@/components/ui/select', () => {
  const SelectCtx = React.createContext<((v: string) => void) | undefined>(undefined);
  return {
    Select: ({ children, onValueChange, disabled }: any) => (
      <fieldset disabled={disabled}>
        <SelectCtx.Provider value={onValueChange}>{children}</SelectCtx.Provider>
      </fieldset>
    ),
    SelectContent: ({ children }: any) => <div>{children}</div>,
    SelectItem: ({ children, value }: any) => {
      const onChange = React.useContext(SelectCtx);
      return (
        <button type="button" data-value={value} onClick={() => onChange?.(value)}>
          {children}
        </button>
      );
    },
    SelectTrigger: ({ children }: any) => <div>{children}</div>,
    SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  };
});

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div role="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <p>{children}</p>,
}));

import { CreateSlotDialog } from '@/components/timetable/SlotDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('CreateSlotDialog', () => {
  beforeEach(() => {
    teacherQuery.data = [
      { id: 's1', user_id: 'teacher-uuid', staff_number: 'T001', profiles: { full_name: 'Jane Doe' } },
    ];
    teacherQuery.isLoading = false;
    teacherQuery.isError = false;
    teacherQuery.error = null;
    teacherQuery.refetch.mockReset();
    teacherSearches.mockClear();
  });

  it('renders when open=true', () => {
    wrap(<CreateSlotDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Create Timetable Slot')).toBeTruthy();
  });

  it('does not render when open=false', () => {
    wrap(<CreateSlotDialog open={false} onOpenChange={vi.fn()} />);
    expect(screen.queryByText('Create Timetable Slot')).toBeNull();
  });

  it('shows Edit title when slot provided', () => {
    const slot = {
      id: 's1',
      class_section_id: 'cs1',
      day_of_week: 1,
      start_time: '08:00',
      end_time: '08:45',
    } as any;
    wrap(<CreateSlotDialog open onOpenChange={vi.fn()} slot={slot} />);
    expect(screen.getByText('Edit Timetable Slot')).toBeTruthy();
  });

  it('shows Class label', () => {
    wrap(<CreateSlotDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Class *')).toBeTruthy();
  });

  it('shows Subject label (renamed from Course)', () => {
    wrap(<CreateSlotDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Subject *')).toBeTruthy();
  });

  it('uses the dedicated staff-id teacher option and preserves it in the write payload', () => {
    createMutate.mockClear();
    wrap(<CreateSlotDialog open onOpenChange={vi.fn()} />);

    fireEvent.click(screen.getByText('Form 1A'));
    fireEvent.click(screen.getByText('MATH - Mathematics'));
    fireEvent.click(screen.getByText('Jane Doe'));
    fireEvent.click(screen.getByText('Monday'));
    fireEvent.click(screen.getByText('Period 1'));
    fireEvent.click(screen.getByText('Create Slot'));

    expect(createMutate.mock.calls[0][0].teacher_id).toBe('s1');
  });

  it('sends teacher search text to the dedicated server query', async () => {
    wrap(<CreateSlotDialog open onOpenChange={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('Search teachers'), {
      target: { value: 'Zulu Teacher' },
    });

    await waitFor(() => expect(teacherSearches).toHaveBeenCalledWith('Zulu Teacher'));
  });

  it('surfaces teacher read failures, blocks saving, and provides retry', () => {
    teacherQuery.isError = true;
    teacherQuery.error = new Error('read failed');
    wrap(<CreateSlotDialog open onOpenChange={vi.fn()} />);

    expect(screen.getByText(/Teacher options could not be loaded/i)).toBeTruthy();
    expect(screen.getByText('Create Slot')).toBeDisabled();
    fireEvent.click(screen.getByText('Retry'));
    expect(teacherQuery.refetch).toHaveBeenCalledTimes(1);
  });

  it('submits a payload matching CreateTimetableEntryDto (timetable_id + period_number + subject_id, no course_id/term_id)', () => {
    createMutate.mockClear();
    wrap(<CreateSlotDialog open onOpenChange={vi.fn()} />);

    // Drive the mocked Selects to populate required state.
    fireEvent.click(screen.getByText('Form 1A'));
    fireEvent.click(screen.getByText('MATH - Mathematics'));
    fireEvent.click(screen.getByText('Monday'));
    fireEvent.click(screen.getByText('Period 1'));

    fireEvent.click(screen.getByText('Create Slot'));

    expect(createMutate).toHaveBeenCalledTimes(1);
    const payload = createMutate.mock.calls[0][0];
    expect(payload.timetable_id).toBe('tt-active');
    expect(payload.period_number).toBe(1);
    expect(payload.subject_id).toBe('c1');
    expect(payload.class_section_id).toBe('cs1');
    expect(payload.day_of_week).toBe('monday');
    expect(payload).not.toHaveProperty('course_id');
    expect(payload).not.toHaveProperty('term_id');
  });

  it('shows Day of Week label', () => {
    wrap(<CreateSlotDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Day of Week *')).toBeTruthy();
  });

  it('shows conflict detection message', () => {
    wrap(<CreateSlotDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText(/automatically detect conflicts/i)).toBeTruthy();
  });

  it('shows Cancel button', () => {
    wrap(<CreateSlotDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows Create Slot submit button', () => {
    wrap(<CreateSlotDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Create Slot')).toBeTruthy();
  });
});
