import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => (
    <div data-testid="select" data-value={value}>{children}</div>
  ),
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-testid={`select-item-${value}`} data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <button type="button" data-testid="select-trigger">{children}</button>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder || ''}</span>,
}));

import { EventAttendeeSection } from '@/components/calendar/EventAttendeeSection';
import type { AttendeeSettings } from '@/components/calendar/calendarEventTypes';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultSettings: AttendeeSettings = {
  attendee_type: 'all_staff',
  department_id: '',
  role: '',
  class_section_id: '',
};

const mockDepartments = [
  { id: 'd1', name: 'Mathematics' },
  { id: 'd2', name: 'English' },
];

const mockClasses = [
  { id: 'c1', name: 'Grade 5A' },
  { id: 'c2', name: 'Grade 6B' },
];

describe('EventAttendeeSection', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <EventAttendeeSection
        attendeeSettings={defaultSettings}
        onAttendeeSettingsChange={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders Who Should Receive Reminders heading', () => {
    const { getByText } = wrap(
      <EventAttendeeSection
        attendeeSettings={defaultSettings}
        onAttendeeSettingsChange={vi.fn()}
      />
    );
    expect(getByText('Who Should Receive Reminders?')).toBeTruthy();
  });

  it('renders Attendee Type label', () => {
    const { getByText } = wrap(
      <EventAttendeeSection
        attendeeSettings={defaultSettings}
        onAttendeeSettingsChange={vi.fn()}
      />
    );
    expect(getByText('Attendee Type')).toBeTruthy();
  });

  it('renders attendee type options', () => {
    const { getByText } = wrap(
      <EventAttendeeSection
        attendeeSettings={defaultSettings}
        onAttendeeSettingsChange={vi.fn()}
      />
    );
    expect(getByText('All Staff')).toBeTruthy();
    expect(getByText('Department')).toBeTruthy();
    expect(getByText('By Role')).toBeTruthy();
    expect(getByText('By Class')).toBeTruthy();
  });

  it('does not render department selector label when attendee_type is all_staff', () => {
    const { queryByText } = wrap(
      <EventAttendeeSection
        attendeeSettings={defaultSettings}
        onAttendeeSettingsChange={vi.fn()}
      />
    );
    // "Department" appears in ATTENDEE_TYPES list (as a SelectItem option) but
    // the conditional department <Label> should not appear in the all_staff state.
    // The department options should not be visible.
    expect(queryByText('Mathematics')).toBeNull();
    expect(queryByText('English')).toBeNull();
  });

  it('renders department options when attendee_type is "department"', () => {
    const { getAllByText } = wrap(
      <EventAttendeeSection
        attendeeSettings={{ ...defaultSettings, attendee_type: 'department' }}
        onAttendeeSettingsChange={vi.fn()}
        departments={mockDepartments}
      />
    );
    // "Department" appears in both the ATTENDEE_TYPES list and the conditional label
    expect(getAllByText('Department').length).toBeGreaterThanOrEqual(1);
  });

  it('renders department options when attendee_type is department', () => {
    const { getByText } = wrap(
      <EventAttendeeSection
        attendeeSettings={{ ...defaultSettings, attendee_type: 'department' }}
        onAttendeeSettingsChange={vi.fn()}
        departments={mockDepartments}
      />
    );
    expect(getByText('Mathematics')).toBeTruthy();
    expect(getByText('English')).toBeTruthy();
  });

  it('renders class select when attendee_type is "class"', () => {
    const { getByText } = wrap(
      <EventAttendeeSection
        attendeeSettings={{ ...defaultSettings, attendee_type: 'class' }}
        onAttendeeSettingsChange={vi.fn()}
        classes={mockClasses}
      />
    );
    expect(getByText('Class')).toBeTruthy();
  });

  it('renders class options when attendee_type is class', () => {
    const { getByText } = wrap(
      <EventAttendeeSection
        attendeeSettings={{ ...defaultSettings, attendee_type: 'class' }}
        onAttendeeSettingsChange={vi.fn()}
        classes={mockClasses}
      />
    );
    expect(getByText('Grade 5A')).toBeTruthy();
    expect(getByText('Grade 6B')).toBeTruthy();
  });

  it('binds the class select to class_section_id (not a phantom class_id)', () => {
    const { getAllByTestId } = wrap(
      <EventAttendeeSection
        attendeeSettings={{ ...defaultSettings, attendee_type: 'class', class_section_id: 'c2' }}
        onAttendeeSettingsChange={vi.fn()}
        classes={mockClasses}
      />
    );
    // The class <Select> must be controlled by class_section_id, so its
    // data-value reflects the chosen class id rather than undefined.
    const selects = getAllByTestId('select');
    expect(selects.some((el) => el.getAttribute('data-value') === 'c2')).toBe(true);
  });

  it('renders role select when attendee_type is "role"', () => {
    const { getByText } = wrap(
      <EventAttendeeSection
        attendeeSettings={{ ...defaultSettings, attendee_type: 'role' }}
        onAttendeeSettingsChange={vi.fn()}
      />
    );
    expect(getByText('Role')).toBeTruthy();
  });

  it('renders role options when attendee_type is role', () => {
    const { getByText } = wrap(
      <EventAttendeeSection
        attendeeSettings={{ ...defaultSettings, attendee_type: 'role' }}
        onAttendeeSettingsChange={vi.fn()}
      />
    );
    expect(getByText('Teacher')).toBeTruthy();
    expect(getByText('Principal')).toBeTruthy();
  });
});
