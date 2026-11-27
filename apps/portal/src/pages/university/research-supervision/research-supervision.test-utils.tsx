/**
 * Shared fixtures for the feature 77 supervision row tests (FR-004, FR-005,
 * FR-008, FR-018, US-77.2, US-77.3). Not a test file itself.
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export const PROJECT_ID = '11111111-1111-4111-8111-111111111111';
export const STAFF_ID = '22222222-2222-4222-8222-222222222222';
export const REVIEW_ID = '33333333-3333-4333-8333-333333333333';
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function renderWithQuery(ui: ReactElement): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

export function version(n: number) {
  return {
    id: `0000000${n}-0000-4000-8000-000000000000`,
    project_id: PROJECT_ID,
    version: n,
    content_digest: String(n).repeat(64).slice(0, 64),
    transition: n === 1 ? 'submitted' : 'revision_required',
    provenance: 'AUTHORED',
    recorded_at: '2026-11-01T09:00:00.000Z',
  };
}

/** An axios-shaped rejection carrying the canonical error envelope. */
export function apiError(status: number, code: string, details: Record<string, unknown> | null = null, requestId = 'req-abc-123') {
  return {
    message: `Request failed with status code ${status}`,
    response: {
      status,
      headers: { 'x-request-id': requestId },
      data: { success: false, data: null, error: { code, message: code, ...(details ? { details } : {}) } },
    },
  };
}

export function lastPost(post: { mock: { calls: unknown[][] } }) {
  const call = post.mock.calls[post.mock.calls.length - 1];
  return {
    url: call[0] as string,
    body: call[1] as Record<string, unknown>,
    headers: (call[2] as { headers: Record<string, string> }).headers,
  };
}
