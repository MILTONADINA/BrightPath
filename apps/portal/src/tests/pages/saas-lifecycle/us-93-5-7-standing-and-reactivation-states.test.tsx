/**
 * Portal states for US-93.5 (BP-SAAS-PAST-DUE-AC-001) and US-93.7
 * (BP-SAAS-REACTIVATE-AC-001): minimum-rights banner during past-due or
 * suspension, "being confirmed" for an indeterminate payment, the empty state
 * that never invents a free plan, and the itemized reactivation blocker list
 * with nothing to submit.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import { backendApi } from '@/lib/api/backendApi';
import SubscriptionStandingPage from '@/pages/billing/saas-standing/SubscriptionStandingPage';
import SaasSubscriptionConsole from '@/pages/platform/saas-lifecycle/SaasSubscriptionConsole';
import { MINIMUM_RIGHTS_TEXT } from '@/lib/api/saas-lifecycle';
import { renderWithClient, standingFixture } from './saas-lifecycle-test-utils';

describe('feature 93 standing and reactivation states', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each(['past_due', 'suspended'])('shows the minimum-rights banner while %s', async (status) => {
    vi.mocked(backendApi.get).mockResolvedValue({ data: { subscription: standingFixture({ status }) } } as never);
    renderWithClient(<SubscriptionStandingPage />);
    const banner = await screen.findByTestId('saas-minimum-rights-banner');
    expect(banner.textContent).toContain(MINIMUM_RIGHTS_TEXT);
    // Status is carried by text, not colour alone.
    expect(screen.getByLabelText(/Subscription status:/)).toBeTruthy();
  });

  it('an indeterminate payment shows "being confirmed" with the next check time and keeps access', async () => {
    vi.mocked(backendApi.get).mockResolvedValue({
      data: {
        subscription: standingFixture({
          status: 'payment_pending',
          payment: { status: 'indeterminate', next_check_at: '2026-11-13T06:00:00.000Z' },
        }),
      },
    } as never);
    renderWithClient(<SubscriptionStandingPage />);
    const notice = await screen.findByTestId('saas-payment-confirming');
    expect(notice.textContent).toContain('Your payment is being confirmed. Your access is not affected.');
    expect(notice.textContent).toContain('13 Nov 2026, 09:00 (Africa/Nairobi, UTC+03:00)');
    expect(screen.queryByTestId('saas-minimum-rights-banner')).toBeNull();
  });

  it('an empty response says "No subscription - contact BrightPath" and invents no plan', async () => {
    vi.mocked(backendApi.get).mockResolvedValue({ data: { subscription: null } } as never);
    renderWithClient(<SubscriptionStandingPage />);
    const empty = await screen.findByTestId('saas-standing-empty');
    expect(empty.textContent).toContain('No subscription - contact BrightPath');
    expect(screen.queryByText(/free|starter|trial/i)).toBeNull();
  });

  it('reactivation shows every blocker and offers nothing to submit', async () => {
    const row = {
      subscription_id: '7f1c2a0e-3333-4c6b-9a55-000000000003',
      tenant_id: 't-1',
      tenant_name: 'Test School',
      status: 'cancelled',
      version: 4,
      timezone: 'Africa/Nairobi',
      current_term_no: 2,
      current_period_end: '2026-10-01T00:00:00.000Z',
      next_term_no: 3,
    };
    vi.mocked(backendApi.get).mockImplementation(((url: string) => {
      if (url.endsWith('/reactivation-eligibility')) {
        return Promise.resolve({
          data: {
            subscription_id: row.subscription_id,
            status: 'cancelled',
            version: 4,
            eligible: false,
            blockers: ['PROFILE_STALE', 'INDETERMINATE_EFFECT', 'EVIDENCE_EXPIRED', 'QUOTA_EXCEEDED', 'ARTIFACT_INCOMPATIBLE'],
            evaluated_at: null,
          },
        });
      }
      return Promise.resolve({
        data: { data: [row], next_cursor: null, admitted_operations: ['saas.subscription.reactivate'] },
      });
    }) as never);
    renderWithClient(<SaasSubscriptionConsole />);
    fireEvent.click(await screen.findByRole('button', { name: 'Reactivate Test School' }));
    const blockers = await screen.findByTestId('saas-reactivation-blockers');
    expect(within(blockers).getAllByRole('listitem')).toHaveLength(5);
    expect(blockers.textContent).toContain('Reactivation is blocked. Contact BrightPath support.');
    expect(screen.queryByRole('button', { name: /reactivate under new terms/i })).toBeNull();
    expect(backendApi.post).not.toHaveBeenCalled();
  });
});
