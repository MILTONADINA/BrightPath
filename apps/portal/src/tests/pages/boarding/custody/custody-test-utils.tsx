/**
 * Shared harness for the boarding custody behaviour tests (feature 06).
 * Each test file mocks `@/lib/api/backend-api-client` itself (vi.mock is
 * hoisted per file); this module only builds providers, routes and errors.
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

export function renderAt(ui: ReactElement, { path, url }: { path: string; url: string }): RenderResult {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path={path} element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** An axios-shaped error carrying the canonical `{ error: { code } }` envelope. */
export function apiError(code: string, status: number, details?: Record<string, unknown>) {
  return Object.assign(new Error(code), {
    response: {
      status,
      data: { success: false, data: null, error: { code, message: 'refused', ...(details ? { details } : {}) } },
    },
  });
}

/** A request that got no answer (lost response, dropped connection). */
export function networkError() {
  return Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
}

/** The shared transport's unwrapped page: bare rows in `data`, cursor in `meta`. */
export function page<T>(rows: T[], nextCursor: string | null = null) {
  return { data: rows, meta: { total: rows.length, limit: 100, hasMore: nextCursor !== null, nextCursor } };
}

export const DORM_ID = '11111111-1111-4111-8111-111111111111';
export const LEARNER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const LEARNER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const ROOM_ID = '22222222-2222-4222-8222-222222222222';
export const ROLL_ID = '33333333-3333-4333-8333-333333333333';
export const STAFF_ID = '44444444-4444-4444-8444-444444444444';

export function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
}

/** Words that must never appear on a custody dashboard (FR-001, FR-013). */
export const WELFARE_WORDS = /welfare|medical|clinic|health|conduct|counsel|diagnos|phone|contact/i;
