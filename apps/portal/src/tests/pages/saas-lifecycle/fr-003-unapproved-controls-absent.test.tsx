/**
 * FR-003 (BP-BLUEPRINT-0488-001): a control without an accepted requirement,
 * acceptance and ADR is not advertised in the portal. On the billing page the
 * cancel control is ABSENT (not greyed) unless the server admits the exact
 * operation, and it disappears when the server answers with the registered
 * disabled/unavailable response. The page never touches the prototype routes.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import { backendApi } from '@/lib/api/backendApi';
import SubscriptionStandingPage from '@/pages/billing/saas-standing/SubscriptionStandingPage';
import { classifyLifecycleError } from '@/lib/api/saas-lifecycle';
import { envelopeError, renderWithClient, standingFixture } from './saas-lifecycle-test-utils';

const CANCEL = 'saas.subscription.cancel';

function mockStanding(admitted: string[]) {
  vi.mocked(backendApi.get).mockResolvedValue({
    data: { subscription: standingFixture({ admitted_operations: admitted }) },
  } as never);
}

describe('FR-003 unapproved controls are absent from the portal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads standing from GET /subscription/standing only', async () => {
    mockStanding([]);
    renderWithClient(<SubscriptionStandingPage />);
    await screen.findByText('Current term');
    expect(backendApi.get).toHaveBeenCalledWith('/subscription/standing');
    expect(vi.mocked(backendApi.get).mock.calls.map((c) => c[0])).not.toContain('/entitlements/subscription');
  });

  it.each([
    ['no admitted list', []],
    ['a SaaS family label', ['saas']],
    ['a wildcard', ['saas.*', '*']],
    ['a prefix of the operation', ['saas.subscription']],
    ['a plan string and a feature flag', ['plan:enterprise', 'feature_flag:subscription_cancel']],
    ['the legacy prototype id', ['saas.subscription.cancel_legacy']],
  ])('with %s the cancel control is absent, not disabled', async (_label, admitted) => {
    mockStanding(admitted);
    renderWithClient(<SubscriptionStandingPage />);
    await screen.findByText('Current term');
    expect(screen.queryByRole('button', { name: /cancel subscription/i })).toBeNull();
  });

  it('with the exact admitted operation the cancel control is shown', async () => {
    mockStanding([CANCEL]);
    renderWithClient(<SubscriptionStandingPage />);
    const button = await screen.findByRole('button', { name: /cancel subscription/i });
    expect(button.hasAttribute('disabled')).toBe(false);
  });

  it.each([
    ['404 RELEASE.OPERATION.DISABLED', 404, 'RELEASE.OPERATION.DISABLED'],
    ['503 RELEASE.AUTHORITY.UNAVAILABLE', 503, 'RELEASE.AUTHORITY.UNAVAILABLE'],
    ['503 RELEASE_AUTHORITY_UNAVAILABLE (Stage A containment)', 503, 'RELEASE_AUTHORITY_UNAVAILABLE'],
    ['403 without a code', 403, null],
  ])('a standing read denied with %s shows "not available" and no controls', async (_l, status, code) => {
    vi.mocked(backendApi.get).mockRejectedValue(envelopeError(status, code));
    renderWithClient(<SubscriptionStandingPage />);
    await screen.findByTestId('saas-standing-denied');
    expect(screen.getByText('This feature is not available.')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('a server denial of the cancel mutation removes the control entirely', async () => {
    mockStanding([CANCEL]);
    vi.mocked(backendApi.post).mockRejectedValue(envelopeError(404, 'RELEASE.OPERATION.DISABLED'));
    renderWithClient(<SubscriptionStandingPage />);
    fireEvent.click(await screen.findByRole('button', { name: /cancel subscription/i }));
    fireEvent.click(screen.getByRole('button', { name: /use the end of the current term/i }));
    fireEvent.change(screen.getByLabelText(/reason for cancelling/i), { target: { value: 'Closing the school' } });
    fireEvent.click(screen.getByRole('button', { name: /review consequences/i }));
    fireEvent.click(await screen.findByRole('button', { name: /confirm cancellation/i }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /cancel subscription/i })).toBeNull());
    const paths = vi.mocked(backendApi.post).mock.calls.map((c) => c[0]);
    expect(paths).toEqual(['/subscription/cancellations']);
    expect(paths).not.toContain('/entitlements/subscription/cancel');
  });

  it('classifies by envelope code before HTTP status', () => {
    expect(classifyLifecycleError(envelopeError(404, 'RELEASE.OPERATION.DISABLED')).kind).toBe('denied');
    expect(classifyLifecycleError(envelopeError(409, 'SUBSCRIPTION.STALE_VERSION')).kind).toBe('conflict');
    expect(classifyLifecycleError(envelopeError(503, 'SOMETHING.ELSE')).kind).toBe('error');
    expect(classifyLifecycleError(new Error('network')).kind).toBe('not_confirmed');
  });
});
