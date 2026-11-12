/**
 * Shared helpers for the boarding transition behaviour tests. Not a test file
 * (vitest collects only *.test.ts(x)). Each test file mocks
 * `@/lib/api/backendApi` and `@/hooks/useOnlineStatus` itself with vi.hoisted.
 */

import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { LeaveRequestRow } from '@/lib/api/boarding/leave-decisions';

export function renderWithClient(ui: ReactElement): RenderResult {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

/** An axios-shaped error carrying the canonical `{ error: { code } }` envelope. */
export function apiError(status: number, code: string) {
  return Object.assign(new Error(code), {
    isAxiosError: true,
    response: { status, data: { success: false, error: { code, message: code } } },
  });
}

/** A lost response: the request may have reached the server; no answer came back. */
export function lostResponse() {
  return Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' });
}

export function ok<T>(data: T) {
  return { data };
}

export function page<T>(rows: T[], nextCursor: string | null = null) {
  return { data: { success: true, data: rows, meta: { nextCursor, hasMore: nextCursor !== null } } };
}

export function leaveRow(overrides: Partial<LeaveRequestRow> = {}): LeaveRequestRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    student_id: '22222222-2222-4222-8222-222222222222',
    requested_by: '33333333-3333-4333-8333-333333333333',
    leave_start: '2026-03-25T08:00:00.000Z',
    leave_end: '2026-03-27T18:00:00.000Z',
    reason: 'Family event',
    destination: null,
    status: 'pending',
    approved_by: null,
    approved_at: null,
    rejection_reason: null,
    sign_out_time: null,
    sign_in_time: null,
    custody_reviewed_at: null,
    appeal_reason: null,
    appealed_at: null,
    students: { first_name: 'Amara', last_name: 'Okonkwo-Mensah', admission_number: 'A-1' },
    ...overrides,
  };
}

export const SNAPSHOT_A = {
  custody_snapshot_ref: 'a'.repeat(64),
  guardian_count: 1,
  guardian_links: [{ relationship: 'mother', can_pickup: true, custody_rights_recorded: true }],
};

export const SNAPSHOT_B = {
  custody_snapshot_ref: 'b'.repeat(64),
  guardian_count: 2,
  guardian_links: [
    { relationship: 'mother', can_pickup: false, custody_rights_recorded: true },
    { relationship: 'aunt', can_pickup: true, custody_rights_recorded: false },
  ],
};

/** Body and headers of the n-th POST made through the mocked backendApi. */
export function postCall(post: { mock: { calls: unknown[][] } }, index: number) {
  const [path, body, config] = post.mock.calls[index] as [
    string,
    Record<string, unknown>,
    { headers?: Record<string, string> } | undefined,
  ];
  return { path, body, key: config?.headers?.['Idempotency-Key'] };
}
