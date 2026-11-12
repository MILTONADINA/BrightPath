/** Shared render helpers for the feature 36 platform lifecycle screen tests. */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export const TENANT_ID = '11111111-1111-4111-8111-111111111111';
export const SUBSCRIPTION_ID = '22222222-2222-4222-8222-222222222222';
export const SUSPENSION_ID = '33333333-3333-4333-8333-333333333333';
export const PLAN_ID = '44444444-4444-4444-8444-444444444444';
export const TENANT_NAME = 'Amani Academy';

export function renderWithClient(ui: ReactElement, path = '/', pattern?: string): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        {pattern ? (
          <Routes>
            <Route path={pattern} element={ui} />
          </Routes>
        ) : (
          ui
        )}
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** An axios-shaped refusal with the shared error envelope. */
export function refusal(code: string, status = 409) {
  return Object.assign(new Error(code), { isAxiosError: true, response: { status, data: { error: { code } } } });
}

export function approvedOffer(overrides: Record<string, unknown> = {}) {
  const now = Date.now();
  return {
    id: '55555555-5555-4555-8555-555555555555',
    offer_key: 'first-school',
    version: 2,
    plan_code: 'core',
    eligible_tenant_id: TENANT_ID,
    cohort: null,
    country_code: 'KE',
    currency: 'KES',
    price_amount: '1500',
    billing_period: 'month',
    tax_code: 'VAT',
    tax_rate: '0.16',
    entitlements: { attendance: true },
    trial_days: 30,
    trial_conversion: 'none',
    terms_ref: 'OWNER-COMMERCIAL-001/r1',
    valid_from: new Date(now - 86_400_000).toISOString(),
    valid_to: new Date(now + 86_400_000 * 30).toISOString(),
    state: 'approved',
    authored_by: 'author-1',
    approved_by: 'approver-2',
    approved_at: new Date(now - 3_600_000).toISOString(),
    ...overrides,
  };
}
