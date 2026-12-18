import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
  DialogTrigger: ({ children, ...props }: any) => <div data-testid="dialogtrigger" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>,
}));

import { ScheduleEntryDialog } from '@/pages/scheduling/ScheduleEntryDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  class_id: '',
  subject_id: '',
  teacher_id: '',
  day_of_week: '',
  start_time: '',
  end_time: '',
  period_number: 1,
  room: '',
};

describe('ScheduleEntryDialog', () => {
  it('names the timetable in the header and Cancel closes the dialog', () => {
    const onOpenChange = vi.fn();
    const { getByText, getByRole } = wrap(
      <ScheduleEntryDialog
        open={false}
        onOpenChange={onOpenChange}
        formData={defaultFormData}
        setFormData={vi.fn()}
        timetableName="Test Timetable"
        classes={[]}
        subjects={[]}
        teachers={[]}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(getByText('Create Schedule Entry')).toBeInTheDocument();
    expect(getByText('Add a new timetable entry for Test Timetable')).toBeInTheDocument();
    expect(getByRole('button', { name: 'Create Entry' })).not.toBeDisabled();
    fireEvent.click(getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('lists the supplied classes, subjects (code - name) and teachers, and edits merge into formData', () => {
    const setFormData = vi.fn();
    const formData = { ...defaultFormData, class_id: 'c1', subject_id: 's1' };
    const { getByText, getByLabelText } = wrap(
      <ScheduleEntryDialog
        open={false}
        onOpenChange={vi.fn()}
        formData={formData}
        setFormData={setFormData}
        timetableName="Morning Schedule"
        classes={[{ id: 'c1', name: 'Form 1A' }]}
        subjects={[{ id: 's1', code: 'MTH', name: 'Mathematics' }]}
        teachers={[{ id: 't1', profiles: { full_name: 'John Doe' } }, { id: 't2' }]}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(getByText('Form 1A')).toBeInTheDocument();
    expect(getByText('MTH - Mathematics')).toBeInTheDocument();
    expect(getByText('John Doe')).toBeInTheDocument();
    expect(getByText('Unknown')).toBeInTheDocument();
    fireEvent.change(getByLabelText(/Start time/), { target: { value: '09:00' } });
    expect(setFormData).toHaveBeenCalledWith({ ...formData, start_time: '09:00' });
  });

  it('disables submit and shows "Creating..." while the entry is being saved', () => {
    const { getByRole, queryByRole } = wrap(
      <ScheduleEntryDialog
        open={false}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        setFormData={vi.fn()}
        timetableName="Test"
        classes={undefined}
        subjects={undefined}
        teachers={undefined}
        onSubmit={vi.fn()}
        isPending={true}
      />
    );
    expect(getByRole('button', { name: 'Creating...' })).toBeDisabled();
    expect(queryByRole('button', { name: 'Create Entry' })).toBeNull();
  });

  it('uses the caller timetable times instead of a hard-coded slot catalogue', () => {
    const { container } = wrap(
      <ScheduleEntryDialog
        open
        onOpenChange={vi.fn()}
        formData={{ ...defaultFormData, start_time: '07:15', end_time: '08:05', period_number: 3 }}
        setFormData={vi.fn()}
        timetableName="Flexible timetable"
        classes={[]}
        subjects={[]}
        teachers={[]}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    const timeInputs = container.querySelectorAll<HTMLInputElement>('input[type="time"]');
    expect(timeInputs[0]?.value).toBe('07:15');
    expect(timeInputs[1]?.value).toBe('08:05');
    expect(container.querySelector<HTMLInputElement>('input[type="number"]')?.value).toBe('3');
  });
});
