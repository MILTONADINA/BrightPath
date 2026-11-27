/**
 * Test harness for the progression write-flow tests: a fresh QueryClient and
 * axios-shaped error helpers. The backend client and connectivity hook are
 * mocked in each test file (vi.mock is hoisted per file).
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export const ORG = '11111111-1111-4111-8111-111111111111';
export const RULE_ID = '22222222-2222-4222-8222-222222222222';
export const POLICY_ID = '33333333-3333-4333-8333-333333333333';
export const OFFERING_ID = '44444444-4444-4444-8444-444444444444';
export const DEFERRAL_ID = '55555555-5555-4555-8555-555555555555';

export function renderWithClient(ui: ReactElement): RenderResult {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

/** Axios-shaped refusal carrying the canonical NestJS error envelope. */
export function refusal(status: number, code: string, details?: Record<string, unknown>) {
  return Object.assign(new Error(code), {
    response: {
      status,
      data: { success: false, data: null, error: { code, message: code, details } },
    },
  });
}

export function denied() {
  return Object.assign(new Error('forbidden'), {
    response: { status: 403, data: { error: { code: 'FORBIDDEN' } } },
  });
}
