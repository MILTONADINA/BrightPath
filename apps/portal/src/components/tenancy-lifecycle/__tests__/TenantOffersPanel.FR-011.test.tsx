/**
 * FR-011 (BP-SAAS-TRIAL-001): a trial is shown only when the approved offer
 * carries explicit trial terms; the client never computes, extends or
 * defaults a trial length.
 */
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args), post: vi.fn() },
}));

import { TenantOffersPanel } from '../TenantOffersPanel';
import { parseTenantOfferEntry } from '@/lib/api/tenant/offers';

const base = {
  id: 'o1',
  offer_key: 'standard',
  version: 1,
  plan_code: 'standard',
  country_code: 'KE',
  currency: 'KES',
  price_amount: '1000.00',
  billing_period: 'month',
  tax_code: 'VAT',
  tax_rate: '0.1600',
  entitlements: {},
  terms_ref: 'TERMS-1',
  valid_from: '2026-11-01T00:00:00.000Z',
  valid_to: '2027-11-01T00:00:00.000Z',
};

const renderWith = (offer: Record<string, unknown>) => {
  mockGet.mockResolvedValue({ data: { status: 'available', offers: [{ offer, terms_digest: 'd' }] } });
  return render(
    <MemoryRouter>
      <TenantOffersPanel />
    </MemoryRouter>,
  );
};

describe('FR-011 approved trial terms only', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the approved trial length and no-conversion term exactly', async () => {
    renderWith({ ...base, trial_days: 14, trial_conversion: 'none' });
    expect(
      await screen.findByText(/Approved trial terms: 14 days, no automatic conversion/),
    ).toBeInTheDocument();
  });

  it('shows no trial when the offer carries none', async () => {
    renderWith({ ...base, trial_days: null, trial_conversion: null });
    await screen.findByText('standard');
    expect(screen.queryByText(/trial/i)).toBeNull();
  });

  it('never defaults or repairs an invalid trial length', () => {
    for (const trial_days of [0, -3, 1.5, '30', undefined]) {
      const entry = parseTenantOfferEntry({ offer: { ...base, trial_days }, terms_digest: 'd' });
      expect(entry?.offer.trial_days).toBeNull();
      expect(entry?.offer.trial_conversion).toBeNull();
    }
  });
});
