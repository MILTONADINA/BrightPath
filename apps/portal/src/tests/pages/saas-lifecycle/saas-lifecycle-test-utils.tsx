/**
 * Shared fixtures for the feature 93 portal tests. Not a test file itself.
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { SubscriptionStanding } from '@/lib/api/saas-lifecycle';

export function renderWithClient(ui: ReactElement): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

export function standingFixture(overrides: Partial<SubscriptionStanding> = {}): SubscriptionStanding {
  return {
    id: '7f1c2a0e-1111-4c6b-9a55-000000000001',
    status: 'active',
    version: 3,
    timezone: 'Africa/Nairobi',
    current_term: {
      id: '7f1c2a0e-2222-4c6b-9a55-000000000002',
      term_no: 1,
      starts_at: '2026-01-01T00:00:00.000Z',
      ends_at: '2099-12-31T21:00:00.000Z',
      plan_version_id: 'plan-v1',
      price_version_id: 'price-v1',
      currency: 'KES',
      amount: '150000.000000',
      status: 'active',
    },
    policy_version: null,
    notices: [],
    payment: null,
    cancellation: null,
    admitted_operations: [],
    ...overrides,
  };
}

/** Axios-shaped rejection carrying the canonical NestJS error envelope. */
export function envelopeError(status: number, code: string | null, details?: Record<string, unknown>) {
  return Object.assign(new Error(`HTTP ${status}`), {
    response: {
      status,
      data: { success: false, data: null, error: { code, message: 'x', ...(details ? { details } : {}) } },
    },
  });
}
