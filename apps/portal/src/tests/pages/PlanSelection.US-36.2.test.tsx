/**
 * Feature 36 US-36.2 / FR-006 (BP-BLUEPRINT-0468-R03-AC-001): selecting a plan
 * in the UI grants no entitlement. The plan page shows the spec's unavailable
 * state ("No approved offer is available for this tenant.") and offers no
 * control that posts to /organization/plan/{upgrade,downgrade}.
 *
 * Failing mutation: restore the enabled "Upgrade"/"Start Free" button with
 * its onClick in PlanSelection.tsx; the "no enabled plan-change control" case
 * fails.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/hooks/usePlanGating', () => ({
  useTenantPlan: () => ({ data: { id: 'sub1', plan_tier: 'standard' }, isLoading: false, error: null, refetch: vi.fn() }),
}));

vi.mock('@/hooks/usePlanSelection', () => ({
  usePlanDefinitions: () => ({
    data: [
      { id: 'plan-free', tier: 'free', name: 'Free', description: 'Starter', monthly_price: '0.00', yearly_price: '0.00', plan_entitlements: [] },
      { id: 'plan-std', tier: 'standard', name: 'Standard', description: 'Growing', monthly_price: '29.00', yearly_price: '348.00', plan_entitlements: [] },
      { id: 'plan-pro', tier: 'premium', name: 'Premium', description: 'Large', monthly_price: '99.00', yearly_price: '1188.00', plan_entitlements: [] },
    ],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

import PlanSelection, { NO_APPROVED_OFFER_MESSAGE } from '@/pages/PlanSelection';

const wrap = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PlanSelection />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('US-36.2 plan selection shows the unavailable state', () => {
  it('shows the spec empty-state message', () => {
    wrap();
    expect(NO_APPROVED_OFFER_MESSAGE).toBe('No approved offer is available for this tenant.');
    expect(screen.getByRole('status').textContent).toContain(NO_APPROVED_OFFER_MESSAGE);
  });

  it('offers no enabled plan-change control (downgrade, free or upgrade)', () => {
    wrap();
    expect(screen.queryByText('Upgrade')).toBeNull();
    expect(screen.queryByText('Start Free')).toBeNull();
    const unavailable = screen.getAllByText('Unavailable');
    expect(unavailable).toHaveLength(2);
    unavailable.forEach((el) => expect((el.closest('button') as HTMLButtonElement).disabled).toBe(true));
    expect(post).not.toHaveBeenCalled();
  });
});
