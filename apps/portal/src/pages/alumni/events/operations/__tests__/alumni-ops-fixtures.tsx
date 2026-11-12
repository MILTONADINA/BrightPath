/**
 * Shared fixtures for the feature 46 portal row tests. Only the transport
 * (`@/lib/api/backendApi`) is mocked in each test file; the client, hooks and
 * components under test are the real ones.
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';
import type {
  AlumniEventSummary,
  AlumniOperationsView,
  AlumniReservationListItem,
  AlumniReservationState,
} from '@/lib/api/alumni-event-operations';

export const EVENT_ID = '11111111-1111-4111-8111-111111111111';
export const RES_ID = '22222222-2222-4222-8222-222222222222';
export const GUEST_ID = '33333333-3333-4333-8333-333333333333';
export const ALUMNUS_ID = '44444444-4444-4444-8444-444444444444';
export const CHECKIN_ID = '55555555-5555-4555-8555-555555555555';

export function renderWithClient(ui: ReactElement): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

export function summary(published: number | null = 2): AlumniEventSummary {
  return {
    event_id: EVENT_ID,
    organization_id: 'org-1',
    state: published ? 'published' : 'draft',
    current_version: published ?? 1,
    published_version: published,
    version: null,
  };
}

export function reservation(
  state: AlumniReservationState,
  overrides: Partial<AlumniReservationListItem> = {},
): AlumniReservationListItem {
  return {
    reservation_id: RES_ID,
    receipt_id: 'rcpt-0001-aaaa',
    intent_id: 'intent-0001',
    state,
    event_id: EVENT_ID,
    event_version: 2,
    received_at_utc: '2026-12-01T09:00:00.000Z',
    received_local: '2026-12-01T12:00',
    timezone_calendar_version: '2026a/Africa/Nairobi',
    source: 'operator',
    guest_ids: [],
    alumni_id: ALUMNUS_ID,
    guests: [],
    ...overrides,
  };
}

export function operationsView(overrides: Partial<AlumniOperationsView> = {}): AlumniOperationsView {
  return { items: [], next_cursor: null, capacity: 10, consumed_units: 0, over_capacity: false, ...overrides };
}

export function checkIn(overrides: Record<string, unknown> = {}) {
  return {
    check_in_id: CHECKIN_ID,
    event_id: EVENT_ID,
    event_version: 2,
    reservation_id: RES_ID,
    guest_id: null,
    kind: 'EVIDENCE',
    corrects_id: null,
    actor_id: 'user-1',
    device_ref: null,
    occurred_at: '2026-12-12T15:05:00.000Z',
    occurred_local: '2026-12-12T18:05',
    ...overrides,
  };
}

/** An HTTP error in the shared envelope (`{ error: { code, details } }`). */
export function httpError(status: number, code: string, details?: Record<string, unknown>) {
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: String(status),
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { success: false, data: null, error: { code, message: code, ...(details ? { details } : {}) } },
  });
}

/** No response at all: a write may have committed (indeterminate). */
export function networkError() {
  return new AxiosError('Network Error', 'ERR_NETWORK');
}

/** Route a mocked `backendApi.get` by URL suffix. */
export function routeGet(routes: Record<string, unknown | (() => unknown)>) {
  return async (url: string) => {
    const key = Object.keys(routes)
      .sort((a, b) => b.length - a.length)
      .find((suffix) => url.endsWith(suffix));
    if (!key) throw httpError(404, 'NOT_FOUND');
    const value = routes[key];
    const resolved = typeof value === 'function' ? (value as () => unknown)() : value;
    if (resolved instanceof Error) throw resolved;
    return { data: resolved };
  };
}
