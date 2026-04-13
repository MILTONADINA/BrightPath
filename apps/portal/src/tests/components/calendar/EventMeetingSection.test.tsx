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

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />,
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

import { EventMeetingSection } from '@/components/calendar/EventMeetingSection';
import type { EventFormData } from '@/components/calendar/calendarEventTypes';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseFormData: EventFormData = {
  title: 'Test Event',
  description: '',
  event_type: 'meeting',
  start_date: new Date('2025-01-15'),
  end_date: new Date('2025-01-15'),
  color: '#64748B',
  class_section_id: '',
  meeting_url: '',
  meeting_platform: '',
  sync_to_calendar: false,
  reminder_enabled: true,
  reminder_hours_before: 24,
};

describe('EventMeetingSection', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <EventMeetingSection formData={baseFormData} onFormDataChange={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders Meeting Integration heading', () => {
    const { getByText } = wrap(
      <EventMeetingSection formData={baseFormData} onFormDataChange={vi.fn()} />
    );
    expect(getByText('Meeting Integration (Optional)')).toBeTruthy();
  });

  it('renders Platform label', () => {
    const { getByText } = wrap(
      <EventMeetingSection formData={baseFormData} onFormDataChange={vi.fn()} />
    );
    expect(getByText('Platform')).toBeTruthy();
  });

  it('renders the select dropdown', () => {
    const { getByTestId } = wrap(
      <EventMeetingSection formData={baseFormData} onFormDataChange={vi.fn()} />
    );
    expect(getByTestId('select')).toBeTruthy();
  });

  it('renders platform options', () => {
    const { getByText } = wrap(
      <EventMeetingSection formData={baseFormData} onFormDataChange={vi.fn()} />
    );
    expect(getByText('Google Meet')).toBeTruthy();
    expect(getByText('Zoom')).toBeTruthy();
    expect(getByText('Microsoft Teams')).toBeTruthy();
    expect(getByText('Other')).toBeTruthy();
  });

  it('does not render Meeting Link input when no platform is selected', () => {
    const { queryByText } = wrap(
      <EventMeetingSection formData={baseFormData} onFormDataChange={vi.fn()} />
    );
    expect(queryByText('Meeting Link')).toBeNull();
  });

  it('renders Meeting Link input when platform is selected', () => {
    const { getByText } = wrap(
      <EventMeetingSection
        formData={{ ...baseFormData, meeting_platform: 'google_meet' }}
        onFormDataChange={vi.fn()}
      />
    );
    expect(getByText('Meeting Link')).toBeTruthy();
  });

  it('renders the URL input field when platform is selected', () => {
    const { getByTestId } = wrap(
      <EventMeetingSection
        formData={{ ...baseFormData, meeting_platform: 'zoom' }}
        onFormDataChange={vi.fn()}
      />
    );
    expect(getByTestId('input')).toBeTruthy();
  });

  it('displays the meeting URL value in the input', () => {
    const { getByTestId } = wrap(
      <EventMeetingSection
        formData={{ ...baseFormData, meeting_platform: 'zoom', meeting_url: 'https://zoom.us/j/123' }}
        onFormDataChange={vi.fn()}
      />
    );
    const input = getByTestId('input') as HTMLInputElement;
    expect(input.value).toBe('https://zoom.us/j/123');
  });

  it('shows placeholder for meeting URL input', () => {
    const { getByPlaceholderText } = wrap(
      <EventMeetingSection
        formData={{ ...baseFormData, meeting_platform: 'google_meet' }}
        onFormDataChange={vi.fn()}
      />
    );
    expect(getByPlaceholderText('https://meet.google.com/xxx-yyyy-zzz')).toBeTruthy();
  });
});
