// Shared fixtures for the feature 46 editor behaviour tests. Each test file
// declares its own vi.mock calls (they are hoisted per file); this kit only
// builds server views, axios-shaped errors and form helpers.
import React from 'react';
import { fireEvent, render, screen, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AlumniEventVersion, AlumniEventView } from '@/lib/api/alumni-event-setup';

export const ORG_ID = '11111111-1111-4111-8111-111111111111';
export const EVENT_ID = '22222222-2222-4222-8222-222222222222';
export const VENUE_REF = '33333333-3333-4333-8333-333333333333';
export const LOCATION_REF = '44444444-4444-4444-8444-444444444444';
export const POLICY_VERSION_ID = '55555555-5555-4555-8555-555555555555';
export const POLICY_ID = '66666666-6666-4666-8666-666666666666';
export const FEE_REF = '77777777-7777-4777-8777-777777777777';

export const FORBIDDEN_EVENT_KEYS = [
  'audience',
  'audience_rule',
  'graduation_year',
  'programme',
  'meeting_url',
  'meeting_password',
  'password',
  'provider_session_ref',
  'paid',
  'is_paid',
  'payment_status',
  'capacity',
  'registration_window',
  'location',
  'event_date',
  'timezone',
  'guest_count',
];

export function versionRow(patch: Partial<AlumniEventVersion> = {}): AlumniEventVersion {
  return {
    id: 'ver-1',
    event_id: EVENT_ID,
    version: 1,
    title: 'Class reunion',
    event_type: 'reunion',
    description: null,
    local_start: null,
    local_end: null,
    timezone: 'Africa/Cairo',
    timezone_calendar_version: null,
    start_utc: null,
    end_utc: null,
    location_ref_id: null,
    policy_version_id: null,
    fee_obligation_ref: null,
    provider_session_ref: null,
    audience_rule_version: 'alumni-audience-v1',
    state: 'DRAFT',
    published_at: null,
    ...patch,
  };
}

export function eventView(version: AlumniEventVersion, patch: Partial<AlumniEventView> = {}): AlumniEventView {
  return {
    event_id: EVENT_ID,
    organization_id: ORG_ID,
    state: 'DRAFT',
    current_version: version.version,
    published_version: null,
    version,
    ...patch,
  };
}

/** An axios-shaped rejection carrying the canonical `{ error: { code, details } }` envelope. */
export function apiError(status: number, code: string, details?: Record<string, unknown>) {
  return Object.assign(new Error(code), {
    isAxiosError: true,
    response: { status, data: { success: false, data: null, error: { code, message: code, details } } },
  });
}

/** A transport failure with no response: the outcome is unknown. */
export function networkError() {
  return Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' });
}

export function renderWithClient(ui: React.ReactElement): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

export function typeInto(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

export function fillBasics(title = 'Class reunion', type = 'reunion') {
  typeInto(/^Event title/, title);
  typeInto(/^Event type/, type);
}

export function fillInterval(start: [string, string], end: [string, string]) {
  typeInto(/^Start date/, start[0]);
  typeInto(/^Start time/, start[1]);
  typeInto(/^End date/, end[0]);
  typeInto(/^End time/, end[1]);
}

export function clickButton(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
}

/** The body and Idempotency-Key header of the n-th call to a mocked axios method. */
export function callOf(mock: { mock: { calls: unknown[][] } }, index = 0) {
  const [url, body, config] = mock.mock.calls[index] as [string, Record<string, unknown>, { headers?: Record<string, string> }];
  return { url, body, key: config?.headers?.['Idempotency-Key'] };
}
