/**
 * Shared helpers for the feature 29 payroll behaviour tests. vi.mock calls
 * stay in each test file (they are hoisted per file); this module only builds
 * render wrappers and axios-shaped refusals.
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export function renderPayroll(ui: ReactElement): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

/** An axios-like rejection carrying the canonical `{ error: { code, details } }` envelope. */
export function payrollRefusal(
  status: number,
  code: string,
  details?: Record<string, unknown>,
  requestId = 'req-test-1',
) {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    config: { headers: { 'X-Request-Id': requestId } },
    response: {
      status,
      headers: { 'x-request-id': requestId },
      data: { success: false, data: null, error: { code, message: code, ...(details ? { details } : {}) } },
    },
  });
}

type PostCall = [string, Record<string, unknown>, { headers?: Record<string, string> }?];

/** Asserts the effect carried one intent id in both the header and the body key. */
export function intentOf(call: unknown, bodyKey: 'intentId' = 'intentId'): string {
  const [, body, config] = call as PostCall;
  const header = config?.headers?.['Idempotency-Key'];
  const inBody = body?.[bodyKey];
  if (typeof header !== 'string' || header.length === 0) throw new Error('missing Idempotency-Key header');
  if (header !== inBody) throw new Error(`header ${header} != body ${String(inBody)}`);
  return header;
}

/** react-i18next stand-in that returns the English default (like an unloaded namespace). */
export function i18nMock() {
  return {
    useTranslation: () => ({
      t: (key: string, opts?: { defaultValue?: string }) => opts?.defaultValue ?? key,
      i18n: { language: 'en' },
    }),
  };
}
