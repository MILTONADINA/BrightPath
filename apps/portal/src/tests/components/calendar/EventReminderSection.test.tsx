import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useLocation: () => ({
      pathname: '/',
      search: '',
      hash: '',
      state: null,
      key: 'default',
    }),
  };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => (
    <label htmlFor={htmlFor} {...props}>
      {children}
    </label>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ id, checked, onCheckedChange, ...props }: any) => (
    <input
      data-testid={`switch-${id}`}
      id={id}
      type="checkbox"
      checked={checked}
      onChange={(e) => onCheckedChange(e.target.checked)}
      {...props}
    />
  ),
}));

import { EventReminderSection } from '@/components/calendar/EventReminderSection';
import type { EventFormData } from '@/components/calendar/calendarEventTypes';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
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
  reminder_enabled: false,
  reminder_hours_before: 24,
};

describe('EventReminderSection', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <EventReminderSection
        formData={baseFormData}
        onFormDataChange={vi.fn()}
      />,
    );
    expect(container).toBeTruthy();
  });

  it('renders Reminder Settings heading', () => {
    const { getByText } = wrap(
      <EventReminderSection
        formData={baseFormData}
        onFormDataChange={vi.fn()}
      />,
    );
    expect(getByText('Reminder Settings')).toBeTruthy();
  });

  it('renders Enable Reminders label', () => {
    const { getByText } = wrap(
      <EventReminderSection
        formData={baseFormData}
        onFormDataChange={vi.fn()}
      />,
    );
    expect(getByText('Enable Reminders')).toBeTruthy();
  });

  it('renders reminder_enabled switch', () => {
    const { getByTestId } = wrap(
      <EventReminderSection
        formData={baseFormData}
        onFormDataChange={vi.fn()}
      />,
    );
    expect(getByTestId('switch-reminder_enabled')).toBeDisabled();
  });

  it('reminder switch is unchecked when reminder_enabled is false', () => {
    const { getByTestId } = wrap(
      <EventReminderSection
        formData={baseFormData}
        onFormDataChange={vi.fn()}
      />,
    );
    const sw = getByTestId('switch-reminder_enabled') as HTMLInputElement;
    expect(sw.checked).toBe(false);
  });

  it('reminder switch is checked when reminder_enabled is true', () => {
    const { getByTestId } = wrap(
      <EventReminderSection
        formData={{ ...baseFormData, reminder_enabled: true }}
        onFormDataChange={vi.fn()}
      />,
    );
    const sw = getByTestId('switch-reminder_enabled') as HTMLInputElement;
    expect(sw.checked).toBe(true);
  });

  it('does not render Hours Before Event input when reminder_enabled is false', () => {
    const { queryByText } = wrap(
      <EventReminderSection
        formData={baseFormData}
        onFormDataChange={vi.fn()}
      />,
    );
    expect(queryByText('Hours Before Event')).toBeNull();
  });

  it('renders Hours Before Event input when reminder_enabled is true', () => {
    const { getByText } = wrap(
      <EventReminderSection
        formData={{ ...baseFormData, reminder_enabled: true }}
        onFormDataChange={vi.fn()}
      />,
    );
    expect(getByText('Hours Before Event')).toBeTruthy();
  });

  it('renders reminder hours input when reminder_enabled is true', () => {
    const { getByTestId } = wrap(
      <EventReminderSection
        formData={{ ...baseFormData, reminder_enabled: true }}
        onFormDataChange={vi.fn()}
      />,
    );
    expect(getByTestId('input')).toBeTruthy();
  });

  it('displays reminder_hours_before value in the input', () => {
    const { getByTestId } = wrap(
      <EventReminderSection
        formData={{
          ...baseFormData,
          reminder_enabled: true,
          reminder_hours_before: 48,
        }}
        onFormDataChange={vi.fn()}
      />,
    );
    const input = getByTestId('input') as HTMLInputElement;
    expect(input.value).toBe('48');
  });

  it('renders Sync to Google Calendar label', () => {
    const { getByText } = wrap(
      <EventReminderSection
        formData={baseFormData}
        onFormDataChange={vi.fn()}
      />,
    );
    expect(getByText('Sync to Google Calendar')).toBeTruthy();
  });

  it('renders sync_calendar switch', () => {
    const { getByTestId } = wrap(
      <EventReminderSection
        formData={baseFormData}
        onFormDataChange={vi.fn()}
      />,
    );
    expect(getByTestId('switch-sync_calendar')).toBeDisabled();
  });

  it('states why the unavailable controls are disabled', () => {
    const { getByText } = wrap(
      <EventReminderSection
        formData={baseFormData}
        onFormDataChange={vi.fn()}
      />,
    );
    expect(getByText(/unavailable until a delivery scheduler/)).toBeTruthy();
  });

  it('sync switch is unchecked when sync_to_calendar is false', () => {
    const { getByTestId } = wrap(
      <EventReminderSection
        formData={baseFormData}
        onFormDataChange={vi.fn()}
      />,
    );
    const sw = getByTestId('switch-sync_calendar') as HTMLInputElement;
    expect(sw.checked).toBe(false);
  });

  it('sync switch is checked when sync_to_calendar is true', () => {
    const { getByTestId } = wrap(
      <EventReminderSection
        formData={{ ...baseFormData, sync_to_calendar: true }}
        onFormDataChange={vi.fn()}
      />,
    );
    const sw = getByTestId('switch-sync_calendar') as HTMLInputElement;
    expect(sw.checked).toBe(true);
  });
});
