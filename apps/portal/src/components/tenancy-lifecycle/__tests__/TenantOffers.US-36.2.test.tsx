/**
 * US-36.2 (BP-SAAS-ACTIVATE-AC-001, BP-SAAS-CATALOG-AC-001,
 * BP-BLUEPRINT-0468-R0x-AC-001): selecting a plan or trial in the UI grants
 * no entitlement while unapproved, and a manipulated or stale offer in the
 * response never becomes displayed terms.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_key: string, fallback: string) => fallback }),
}));

import { PlanStepAdapter } from '@/components/onboarding/PlanStepAdapter';
import { parseTenantOffersResponse } from '@/lib/api/tenant/offers';

describe('US-36.2 UI selection grants nothing', () => {
  beforeEach(() => vi.clearAllMocks());

  it('onboarding plan step never posts an activation, free plan or trial request', async () => {
    mockGet.mockResolvedValue({ data: { status: 'unavailable' } });
    const onNext = vi.fn();
    render(
      <MemoryRouter>
        <PlanStepAdapter onNext={onNext} correlationId="c" stepNumber={4} totalSteps={12} />
      </MemoryRouter>,
    );
    expect(await screen.findByText('No approved offer is available for this tenant.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('a manipulated answer (free status, wildcard plan, non-decimal price) never becomes terms', () => {
    expect(parseTenantOffersResponse({ status: 'available', plan: 'free' })).toEqual({ kind: 'unavailable' });
    const manipulated = {
      status: 'available',
      offers: [
        {
          terms_digest: 'd',
          offer: {
            id: 'o', offer_key: 'k', version: 1, plan_code: 'enterprise', country_code: 'KE',
            currency: 'KES', price_amount: '-1', billing_period: 'year', tax_code: 'VAT',
            tax_rate: '0.16', entitlements: {}, terms_ref: 'T', valid_from: 'a', valid_to: 'b',
          },
        },
      ],
    };
    expect(parseTenantOffersResponse(manipulated)).toEqual({ kind: 'unavailable' });
  });
});
