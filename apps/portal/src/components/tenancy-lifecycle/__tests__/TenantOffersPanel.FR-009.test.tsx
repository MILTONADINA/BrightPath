/**
 * FR-009 (BP-SAAS-CATALOG-001): absence of an approved offer reads as
 * "unavailable", never as an invented free or default plan; a UI selection
 * grants nothing (the panel has no select/subscribe control at all).
 */
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import { NO_APPROVED_OFFER_TEXT, TenantOffersPanel } from '../TenantOffersPanel';
import { parseTenantOffersResponse } from '@/lib/api/tenant/offers';

const offer = {
  id: 'o1',
  offer_key: 'standard',
  version: 2,
  plan_code: 'standard-secondary',
  country_code: 'KE',
  currency: 'KES',
  price_amount: '45000.00',
  billing_period: 'year',
  tax_code: 'VAT',
  tax_rate: '0.1600',
  entitlements: { attendance: true },
  trial_days: null,
  trial_conversion: null,
  terms_ref: 'OWNER-COMMERCIAL-001/KE/2026-11',
  valid_from: '2026-11-01T00:00:00.000Z',
  valid_to: '2027-11-01T00:00:00.000Z',
};

const renderPanel = () =>
  render(
    <MemoryRouter>
      <TenantOffersPanel />
    </MemoryRouter>,
  );

describe('FR-009 TenantOffersPanel', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads only GET /entitlements/offers', async () => {
    mockGet.mockResolvedValue({ data: { status: 'unavailable' } });
    renderPanel();
    await waitFor(() => expect(mockGet).toHaveBeenCalledWith('/entitlements/offers'));
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('shows the unavailable empty state and a contact-support next step', async () => {
    mockGet.mockResolvedValue({ data: { status: 'unavailable' } });
    renderPanel();
    expect(await screen.findByText(NO_APPROVED_OFFER_TEXT)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /contact support/i })).toHaveAttribute('href', '/help');
    expect(screen.queryByText(/free|starter|default plan/i)).toBeNull();
  });

  it('treats an empty or malformed "available" answer as unavailable', () => {
    expect(parseTenantOffersResponse({ status: 'available', offers: [] })).toEqual({ kind: 'unavailable' });
    expect(parseTenantOffersResponse({ status: 'available', offers: [{ offer: { id: 'x' } }] })).toEqual({
      kind: 'unavailable',
    });
    expect(parseTenantOffersResponse(null)).toEqual({ kind: 'unavailable' });
    expect(parseTenantOffersResponse({ status: 'free' })).toEqual({ kind: 'unavailable' });
  });

  it('drops a priceless offer instead of presenting it as free', () => {
    const result = parseTenantOffersResponse({
      status: 'available',
      offers: [{ offer: { ...offer, price_amount: null }, terms_digest: 'd' }],
    });
    expect(result).toEqual({ kind: 'unavailable' });
  });

  it('shows approved offers read-only with the exact decimal price', async () => {
    mockGet.mockResolvedValue({
      data: { status: 'available', offers: [{ offer, terms_digest: 'abc' }] },
    });
    renderPanel();
    expect(await screen.findByText('standard-secondary')).toBeInTheDocument();
    expect(screen.getByText(/KES 45000\.00 per year/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /subscribe|select|activate|start/i })).toBeNull();
  });

  it('shows a neutral denied state on 403', async () => {
    mockGet.mockRejectedValue({ response: { status: 403, data: { error: { code: 'FORBIDDEN' } } } });
    renderPanel();
    expect(await screen.findByText(/do not have access to commercial offers/i)).toBeInTheDocument();
  });

  it('shows a typed error with retry on a server failure', async () => {
    mockGet.mockRejectedValue({ response: { status: 500, data: {} } });
    renderPanel();
    expect(await screen.findByText('Offers could not be loaded')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
