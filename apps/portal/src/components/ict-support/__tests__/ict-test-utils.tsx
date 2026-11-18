/**
 * Shared helpers for the feature 20 row tests (FR-005, FR-006, FR-007).
 * Each test file declares its own vi.mock calls (they are hoisted per file).
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export function renderWithQuery(ui: ReactElement): RenderResult & { client: QueryClient } {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return { client, ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>) };
}

/** An axios-shaped error carrying the canonical NestJS envelope. */
export function envelopeError(status: number, code: string, requestId = 'req-123', extra: Record<string, unknown> = {}) {
  return Object.assign(new Error(code), {
    response: {
      status,
      data: { success: false, data: null, error: { code, message: code, ...extra } },
      headers: { 'x-request-id': requestId },
    },
  });
}

/** A transport failure with no response: the outcome of a write is unknown. */
export function lostResponseError() {
  return Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
}

export function page<T>(rows: T[], nextCursor: string | null = null) {
  return { data: rows, meta: { hasMore: nextCursor !== null, nextCursor } };
}

export const TICKET = {
  id: 'tk-0001-aaaa',
  organization_id: 'org-1',
  title: 'Projector in room 4 does not turn on',
  description: null,
  category: 'hardware',
  priority: 'normal',
  status: 'open',
  requested_by: 'u-1',
  assigned_to: null,
  resolution_note: null,
  resolution_evidence_class: null,
  resolution_outcome: null,
  escalation_class: 'NONE',
  version: 1,
  resolved_at: null,
  created_at: '2026-11-10T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
} as const;
