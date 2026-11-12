/**
 * Shared helpers for the feature-16 portal behaviour tests.
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export function renderAt(ui: ReactElement, { path = '/', route = '/' }: { path?: string; route?: string } = {}): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** An axios-shaped error carrying the canonical backend error envelope. */
export function apiError(status: number, code: string, details?: Record<string, unknown>) {
  return Object.assign(new Error(code), {
    isAxiosError: true,
    response: {
      status,
      data: { success: false, data: null, error: { code, message: 'x', ...(details ? { details } : {}) } },
    },
  });
}

/** An axios-shaped network failure (no response). */
export function networkError() {
  return Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK', request: {} });
}

export function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value });
}
