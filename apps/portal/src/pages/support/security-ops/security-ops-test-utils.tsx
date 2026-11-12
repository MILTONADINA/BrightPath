/**
 * Test-only helpers for the Feature 33 portal security-ops screens. Each test
 * file mocks '@/lib/backend-api' and '@/hooks/useOnlineStatus' itself (vi.mock
 * is hoisted per file); these helpers only build envelopes and render.
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

export function renderSecurityOps(ui: ReactElement): RenderResult {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The backend success envelope, as backendApi resolves it (axios shape). */
export function ok<T>(data: T) {
  return { data: { success: true, data } };
}

export function keyset<T>(rows: T[], next: string | null = null) {
  return ok({ data: rows, has_more: next !== null, next_cursor: next });
}

/** An axios-like rejection carrying the canonical error envelope. */
export function apiError(status: number, code: string, details?: Record<string, unknown>) {
  return Object.assign(new Error(code), {
    response: {
      status,
      data: { success: false, data: null, error: { code, message: code, ...(details ? { details } : {}) } },
    },
  });
}

/** A rejection with no response at all: the backend was not reachable. */
export function networkError() {
  return Object.assign(new Error('Network Error'), { response: undefined });
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const COMPLETION_LANGUAGE =
  /\ball[\s-]+clear\b|\b(?:evacuation|headcount|head count|roll call|lockdown|access control|patrol|round)s?\s+(?:is\s+|are\s+|was\s+)?(?:complete|completed|done|finished|secured?)\b|\beveryone\s+(?:is\s+)?(?:accounted|safe|out)\b|\bsite\s+(?:is\s+)?safe\b|\b(?:visitor\s+)?cleared\b/i;
