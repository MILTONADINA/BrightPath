import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export const ORG = '11111111-1111-4111-8111-111111111111';
export const USER = '22222222-2222-4222-8222-222222222222';
export const OTHER = '33333333-3333-4333-8333-333333333333';
export const ASSET = '44444444-4444-4444-8444-444444444444';
export const FAULT = '55555555-5555-4555-8555-555555555555';
export const WORK_ORDER = '66666666-6666-4666-8666-666666666666';
export const DISPOSAL = '77777777-7777-4777-8777-777777777777';

export function renderWithQuery(ui: ReactElement): RenderResult {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

/** An axios-shaped rejection carrying the canonical { error: { code } } envelope. */
export function coded(status: number, code: string, details?: Record<string, unknown>) {
  return Object.assign(new Error(`HTTP ${status}`), {
    response: { status, data: { success: false, data: null, error: { code, message: code, details } } },
  });
}

/** A timeout / network failure: no response and therefore no code. */
export function indeterminate() {
  return Object.assign(new Error('timeout of 30000ms exceeded'), { code: 'ECONNABORTED' });
}

/** Asserts a mutation call carried Idempotency-Key equal to the body intent_id. */
export function intentOf(call: unknown[]): string {
  const body = call[1] as { intent_id?: string };
  const config = call[2] as { headers?: Record<string, string> };
  const key = config?.headers?.['Idempotency-Key'];
  if (!body?.intent_id || key !== body.intent_id) {
    throw new Error(`intent mismatch: header=${String(key)} body=${String(body?.intent_id)}`);
  }
  return key;
}
