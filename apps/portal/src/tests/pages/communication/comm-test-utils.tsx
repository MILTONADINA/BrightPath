/**
 * features/feature-09 test helpers: a render wrapper with a fresh QueryClient
 * and router, a capability-aware backendApi.get stub and an axios-shaped error.
 * The importing test must vi.mock('@/lib/api/backendApi') and
 * vi.mock('@/contexts/AuthContext') itself (vi.mock is hoisted per file).
 */

import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export const ORG_ID = '11111111-1111-4111-8111-111111111111';
export const UUID_RE = /^[0-9a-f-]{36}$/i;

export function renderWithProviders(ui: ReactElement, opts: { path?: string; route?: string } = {}): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const route = opts.route ?? '/';
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={opts.path ?? '/'} element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** An axios-like rejection carrying the backend envelope code. */
export function apiError(code: string, status = 403) {
  return Object.assign(new Error(code), {
    response: { status, data: { error: { code, message: code } } },
  });
}

/** One complete page of GET /me/capabilities admitting `ids`. */
export function projectionBody(ids: string[]) {
  return {
    release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
    items: ids.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
    meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
  };
}

/**
 * Builds a backendApi.get implementation: the capability projection answers
 * with `capabilities`; other paths answer from `routes` (value or Error).
 */
export function getStub(capabilities: string[], routes: Record<string, unknown> = {}) {
  return async (path: string) => {
    if (path === '/communication/capabilities') return { data: { capabilities } };
    // FR-024.a: the named school grants are read from the capability projection.
    if (path === '/me/capabilities') return { data: projectionBody(capabilities) };
    for (const [prefix, value] of Object.entries(routes)) {
      if (path === prefix || path.startsWith(`${prefix}?`)) {
        if (value instanceof Error) throw value;
        return { data: value };
      }
    }
    throw apiError('NOT_FOUND', 404);
  };
}

export function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
  window.dispatchEvent(new Event(online ? 'online' : 'offline'));
}
