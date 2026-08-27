/**
 * End-to-end proof for the Payment Analytics currency label.
 *
 * PaymentAnalytics.test.tsx stubs `useTenantConfig` wholesale, so it can never
 * see a mislabelled amount. This file renders the page against the REAL hook and
 * the real wire shape of `GET /organization/config/detailed` — where `currency`
 * is an ISO-4217 code STRING, because `tenants.currency` is
 * `String @db.VarChar(3)` — and asserts a non-KES tenant's money ends up
 * labelled in that tenant's currency rather than in Kenyan shillings.
 *
 * Only the non-KES case lives here: until the tenant-config query settles the
 * page legitimately renders the KES defaults, so a "KES tenant still shows KSh"
 * assertion would pass without the query ever resolving. That invariant is
 * asserted post-settle in src/tests/hooks/useTenantConfig.test.ts instead.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const tenantApi = vi.hoisted(() => ({
  getTenantIdFromAuth: vi.fn(),
  fetchTenantConfigTable: vi.fn(),
}));

vi.mock('@/lib/api/tenant', () => tenantApi);

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const analytics = vi.hoisted(() => ({ currency: null as string | null }));

vi.mock('@/hooks/usePaymentAnalytics', () => ({
  usePaymentAnalytics: () => ({
    data: {
      currency: analytics.currency,
      total_collected: '1250.00',
      total_pending: '400.00',
      total_overdue: '75.00',
      collection_rate: 72.5,
      payment_method_breakdown: [],
    },
    isLoading: false,
    error: null,
  }),
}));

import PaymentAnalytics from '@/pages/finance/PaymentAnalytics';

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <PaymentAnalytics />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  tenantApi.getTenantIdFromAuth.mockReset().mockResolvedValue('t1');
  tenantApi.fetchTenantConfigTable.mockReset();
  analytics.currency = null;
});

describe('PaymentAnalytics tenant currency', () => {
  it('labels a Nigerian tenant’s revenue in naira, never in Kenyan shillings', async () => {
    tenantApi.fetchTenantConfigTable.mockResolvedValue({
      id: 't1',
      tenant_id: 't1',
      currency: 'NGN',
      timezone: 'Africa/Lagos',
    });

    const { container } = renderPage();

    await waitFor(() => expect(container.textContent).toContain('₦ 1,250'));
    expect(container.textContent).not.toContain('KSh');
    expect(container.textContent).toContain('₦ 400');
    expect(container.textContent).toContain('₦ 75');
  });

  it('prefers the unit the BACKEND summed over the tenant’s configured one', async () => {
    // /finance/analytics/payments narrows its aggregate to one currency and
    // says which. A tenant that switched units still holds rows in the old one,
    // so the configured symbol can disagree with the rows actually summed —
    // and the label must follow the rows.
    analytics.currency = 'GHS';
    tenantApi.fetchTenantConfigTable.mockResolvedValue({
      id: 't1',
      tenant_id: 't1',
      currency: 'NGN',
      timezone: 'Africa/Lagos',
    });

    const { container } = renderPage();

    await waitFor(() => expect(container.textContent).toContain('GH₵ 1,250'));
    expect(container.textContent).not.toContain('₦ 1,250');
  });
});
