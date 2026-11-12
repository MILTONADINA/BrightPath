/**
 * Shared fixtures for the feature-43 time and capture behaviour tests.
 * Shapes mirror backend/src/staff/work-leave/work-leave-time.helper.ts
 * (projectObservation, readDays) and work-leave-capture.helper.ts
 * (readCaptureCapabilities). Not a test file itself.
 */
import { fireEvent, screen } from '@testing-library/react';
import type { WorkLeaveObservation } from '@/lib/api/work-leave/time';

export const STAFF = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const OBS_A = '33333333-3333-4333-8333-333333333333';
export const OBS_B = '44444444-4444-4444-8444-444444444444';
export const ACTOR = '55555555-5555-4555-8555-555555555555';

export function observation(over: Partial<WorkLeaveObservation> = {}): WorkLeaveObservation {
  return {
    id: OBS_A,
    staff_id: STAFF,
    source: 'MANUAL',
    direction: 'IN',
    observed_at: '2026-03-02T07:45:00.000Z',
    work_date: '2026-03-02',
    uncertainty_seconds: 900,
    state: 'ACCEPTED',
    corrects_id: null,
    entered_by: ACTOR,
    entry_reason: 'Paper register at the gate',
    device_skew_ms: null,
    recorded_at: '2026-03-02T09:00:00.000Z',
    record_kind: 'OBSERVED',
    ...over,
  };
}

export function daysView(days: unknown[]) {
  return { data: { staff_id: STAFF, days } };
}

export const UNRESOLVED_DAY = { date: '2026-03-02', scheduled: true, state: 'TIME_EVIDENCE_UNRESOLVED', observations: [] };
export const LEAVE_DAY = { date: '2026-03-03', scheduled: true, state: 'LEAVE', observations: [] };
export const NOT_SCHEDULED_DAY = { date: '2026-03-07', scheduled: false, state: 'NOT_SCHEDULED', observations: [] };

export function capabilities(over: Partial<Record<string, boolean>> = {}) {
  const channels = ['MANUAL', 'QR', 'CARD', 'LOCATION', 'BIOMETRIC'].map((channel) => ({
    channel,
    enabled: over[channel] ?? channel === 'MANUAL',
    requires: channel === 'LOCATION' || channel === 'BIOMETRIC' ? 'Requires impact assessment and accessible alternative' : null,
  }));
  return { data: { organization_id: SCHOOL, channels } };
}

export function apiError(code: string) {
  return Object.assign(new Error(code), { response: { status: 400, data: { error: { code } } } });
}

/** No response at all: the client treats this as offline/indeterminate. */
export function noResponse() {
  return Object.assign(new Error('Network Error'), { request: {} });
}

export function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value });
}

/** Fill the day-view form with keyboard-operable native inputs and submit. */
export function chooseDays(opts: { school?: string; from?: string; to?: string } = {}) {
  fireEvent.change(screen.getByLabelText(/staff id/i), { target: { value: STAFF } });
  if (opts.school !== '') {
    fireEvent.change(screen.getByLabelText(/school id/i), { target: { value: opts.school ?? SCHOOL } });
  }
  fireEvent.change(screen.getByLabelText(/^from/i), { target: { value: opts.from ?? '2026-03-01' } });
  fireEvent.change(screen.getByLabelText(/^to/i), { target: { value: opts.to ?? '2026-03-07' } });
  fireEvent.click(screen.getByRole('button', { name: /show days/i }));
}

/** Route GET calls by path. */
export function routeGets(get: { mockImplementation: (fn: (url: string) => unknown) => unknown }, routes: {
  days?: () => unknown;
  caps?: () => unknown;
}) {
  get.mockImplementation((url: string) => {
    if (url === '/staff/time-observations/days') return routes.days ? routes.days() : Promise.resolve(daysView([]));
    if (url.startsWith('/staff/capture-capabilities/')) return routes.caps ? routes.caps() : Promise.resolve(capabilities());
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}
