import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

// Mock hooks used indirectly by imported types
vi.mock('@/hooks/useCalendarEvents', () => ({
  useCalendarEvents: () => ({ data: [] }),
  useCreateCalendarEvent: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateCalendarEvent: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

// Mock UI components
vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, placeholder, ...props }: any) =>
    React.createElement('input', { id, value, onChange, placeholder, ...props }),
}));
vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) =>
    React.createElement('label', { htmlFor, ...props }, children),
}));
vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, rows }: any) =>
    React.createElement('textarea', { id, value, onChange, placeholder, rows }),
}));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) =>
    React.createElement('div', { 'data-testid': 'select', 'data-value': value }, children),
  SelectTrigger: ({ children }: any) =>
    React.createElement('div', { 'data-testid': 'select-trigger' }, children),
  SelectValue: ({ placeholder }: any) =>
    React.createElement('span', null, placeholder ?? ''),
  SelectContent: ({ children }: any) =>
    React.createElement('div', { 'data-testid': 'select-content' }, children),
  SelectItem: ({ children, value }: any) =>
    React.createElement('div', { 'data-testid': `select-item-${value}` }, children),
}));

import { EventFormFields } from '@/components/calendar/EventFormFields';
import { DEFAULT_FORM_DATA, EventFormData } from '@/components/calendar/calendarEventTypes';

const defaultFormData: EventFormData = { ...DEFAULT_FORM_DATA };

const wrap = (formData = defaultFormData, onFormDataChange = vi.fn(), classes?: any[]) =>
  render(React.createElement(EventFormFields, { formData, onFormDataChange, classes }));

describe('EventFormFields', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    const { container } = wrap();
    expect(container).toBeTruthy();
  });

  it('renders Event Title label', () => {
    wrap();
    expect(screen.getByText('Event Title')).toBeInTheDocument();
  });

  it('renders title input', () => {
    wrap();
    expect(screen.getByPlaceholderText('Enter event title')).toBeInTheDocument();
  });

  it('renders Event Type label', () => {
    wrap();
    expect(screen.getByText('Event Type')).toBeInTheDocument();
  });

  it('renders the event type select', () => {
    wrap();
    expect(screen.getAllByTestId('select').length).toBeGreaterThan(0);
  });

  it('renders description textarea', () => {
    wrap();
    expect(screen.getByPlaceholderText('Enter event description')).toBeInTheDocument();
  });

  it('renders Description label', () => {
    wrap();
    expect(screen.getByText(/description/i)).toBeInTheDocument();
  });

  it('renders all EVENT_TYPES as select items', () => {
    wrap();
    expect(screen.getByTestId('select-item-holiday')).toBeInTheDocument();
    expect(screen.getByTestId('select-item-exam')).toBeInTheDocument();
    expect(screen.getByTestId('select-item-meeting')).toBeInTheDocument();
    expect(screen.getByTestId('select-item-custom')).toBeInTheDocument();
  });

  it('calls onFormDataChange when title is changed', () => {
    const onChange = vi.fn();
    wrap(defaultFormData, onChange);
    const titleInput = screen.getByPlaceholderText('Enter event title');
    fireEvent.change(titleInput, { target: { value: 'New Event' } });
    expect(onChange).toHaveBeenCalled();
  });

  it('calls onFormDataChange with updated title', () => {
    const onChange = vi.fn();
    wrap(defaultFormData, onChange);
    const titleInput = screen.getByPlaceholderText('Enter event title');
    fireEvent.change(titleInput, { target: { value: 'New Event' } });
    expect(onChange.mock.calls[0][0]).toMatchObject({ title: 'New Event' });
  });

  it('calls onFormDataChange when description is changed', () => {
    const onChange = vi.fn();
    wrap(defaultFormData, onChange);
    const textarea = screen.getByPlaceholderText('Enter event description');
    fireEvent.change(textarea, { target: { value: 'Event desc' } });
    expect(onChange).toHaveBeenCalled();
  });

  it('displays current title value', () => {
    wrap({ ...defaultFormData, title: 'Existing Title' });
    expect(screen.getByDisplayValue('Existing Title')).toBeInTheDocument();
  });

  it('does not render class select when class_id is empty', () => {
    wrap({ ...defaultFormData, class_id: '' });
    expect(screen.queryByText('Associated Class (Optional)')).not.toBeInTheDocument();
  });
});
