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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useTimetable', () => ({
  useCreateTimetableSlot: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateTimetableSlot: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => ({ data: [{ id: 'cs1', name: 'Form 1A' }] }),
  useCourses: () => ({ data: [{ id: 'c1', code: 'MATH', name: 'Mathematics' }] }),
}));

vi.mock('@/types/timetable', () => ({
  DAYS_OF_WEEK: [
    { value: '1', label: 'Monday' },
    { value: '2', label: 'Tuesday' },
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
  Button: ({ children, type, disabled }: any) => <button type={type} disabled={disabled}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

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

  it('shows Course label', () => {
    wrap(<CreateSlotDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Course *')).toBeTruthy();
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
