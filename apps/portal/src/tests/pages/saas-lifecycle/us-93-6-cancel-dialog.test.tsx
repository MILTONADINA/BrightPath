/**
 * US-93.6 portal surface (BP-SAAS-CANCEL-AC-001): explicit effective time,
 * consequences summary with no refund implied, one intent_id reused on retry
 * after a lost response, stale-version reload state, focus management.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
const online = { value: true };
const secondFactor = vi.hoisted(() => vi.fn());
vi.mock('@/lib/web-session/step-up-broker', async (original) => ({
  ...(await original<typeof import('@/lib/web-session/step-up-broker')>()),
  confirmSecondFactor: secondFactor,
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

import { backendApi } from '@/lib/api/backendApi';
import SubscriptionStandingPage from '@/pages/billing/saas-standing/SubscriptionStandingPage';
import { cancellationRequestKey, intentForContent } from '@/pages/billing/saas-standing/cancel-intent.helper';
import { validateCancelForm } from '@/pages/billing/saas-standing/cancel-form.helper';
import { formatExactAmount } from '@/lib/api/saas-lifecycle';
import { envelopeError, renderWithClient, standingFixture } from './saas-lifecycle-test-utils';

function mockStanding(overrides = {}) {
  vi.mocked(backendApi.get).mockResolvedValue({
    data: { subscription: standingFixture({ admitted_operations: ['saas.subscription.cancel'], ...overrides }) },
  } as never);
}

async function openAndReview() {
  fireEvent.click(await screen.findByRole('button', { name: /cancel subscription/i }));
  fireEvent.click(screen.getByRole('button', { name: /use the end of the current term/i }));
  fireEvent.change(screen.getByLabelText(/reason for cancelling/i), { target: { value: 'Closing' } });
  fireEvent.click(screen.getByRole('button', { name: /review consequences/i }));
}

const record = {
  id: 'c1',
  subscription_id: 's1',
  intent_id: 'i1',
  effective_at: '2099-12-31T21:00:00.000Z',
  reason: 'Closing',
  billing_consequences: {
    currencies: [
      { currency: 'KES', settled: '150000.000000', outstanding: '0.000000', refunded: '0.000000', forgiven: '0.000000' },
      { currency: 'USD', settled: '0.000000', outstanding: '25.500000', refunded: '0.000000', forgiven: '0.000000' },
    ],
  },
  tenant_retained: true,
  replayed: false,
};

describe('US-93.6 cancel dialog (BP-SAAS-CANCEL-AC-001)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    online.value = true;
  });

  it('shows the consequences with no refund implied before confirming', async () => {
    mockStanding();
    renderWithClient(<SubscriptionStandingPage />);
    await openAndReview();
    const summary = await screen.findByTestId('saas-cancel-consequences');
    expect(summary.textContent).toMatch(/No\s+refund is implied/);
    expect(summary.textContent).toMatch(/nothing is archived or\s+deleted/);
    expect(summary.textContent).toMatch(/Africa\/Nairobi, UTC\+03:00/);
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('reuses the same intent_id when retrying after a lost response', async () => {
    mockStanding();
    vi.mocked(backendApi.post).mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce({ data: record } as never);
    renderWithClient(<SubscriptionStandingPage />);
    await openAndReview();
    fireEvent.click(await screen.findByRole('button', { name: /confirm cancellation/i }));
    fireEvent.click(await screen.findByRole('button', { name: /try again/i }));
    await screen.findByTestId('saas-cancellation-summary');
    const calls = vi.mocked(backendApi.post).mock.calls;
    expect(calls).toHaveLength(2);
    const [first, second] = calls.map((c) => c[1] as { intent_id: string; base_version: number; effective_at: string });
    expect(first.intent_id).toBe(second.intent_id);
    expect(first.base_version).toBe(3);
    expect(first.effective_at).toMatch(/\+03:00$/);
    expect(calls[0][2]).toEqual({ headers: { 'Idempotency-Key': first.intent_id } });
  });

  it.each([
    ['given', true, 2],
    ['declined', false, 1],
  ])('asks for the second factor and keeps the intent when it is %s', async (_case, granted, sends) => {
    mockStanding();
    secondFactor.mockResolvedValue(granted);
    vi.mocked(backendApi.post)
      .mockRejectedValueOnce(envelopeError(403, 'SECURITY.STEP_UP.REQUIRED'))
      .mockResolvedValueOnce({ data: record } as never);
    renderWithClient(<SubscriptionStandingPage />);
    await openAndReview();
    fireEvent.click(await screen.findByRole('button', { name: /confirm cancellation/i }));
    await screen.findByTestId(granted ? 'saas-cancellation-summary' : 'saas-cancel-error');
    const calls = vi.mocked(backendApi.post).mock.calls;
    expect(secondFactor).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(sends);
    expect(new Set(calls.map((c) => (c[1] as { intent_id: string }).intent_id)).size).toBe(1);
  });

  it('lists consequences per currency and never sums them', async () => {
    mockStanding();
    vi.mocked(backendApi.post).mockResolvedValue({ data: record } as never);
    renderWithClient(<SubscriptionStandingPage />);
    await openAndReview();
    fireEvent.click(await screen.findByRole('button', { name: /confirm cancellation/i }));
    const summary = await screen.findByTestId('saas-cancellation-summary');
    const items = summary.querySelectorAll('li');
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('KES');
    expect(items[1].textContent).toContain('USD');
    await waitFor(() => expect(document.activeElement).toBe(summary));
    expect(screen.queryByRole('button', { name: /cancel subscription/i })).toBeNull();
  });

  it('a stale version shows the reload state', async () => {
    mockStanding();
    vi.mocked(backendApi.post).mockRejectedValue(envelopeError(409, 'SUBSCRIPTION.STALE_VERSION'));
    renderWithClient(<SubscriptionStandingPage />);
    await openAndReview();
    fireEvent.click(await screen.findByRole('button', { name: /confirm cancellation/i }));
    expect(await screen.findByTestId('saas-standing-conflict')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
  });

  it('offline: shows the online-only banner and sends nothing', async () => {
    online.value = false;
    mockStanding();
    renderWithClient(<SubscriptionStandingPage />);
    expect(await screen.findByTestId('saas-offline-banner')).toBeTruthy();
    await openAndReview();
    const confirm = await screen.findByRole('button', { name: /confirm cancellation/i });
    expect(confirm.hasAttribute('disabled')).toBe(true);
    fireEvent.click(confirm);
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('rejects a past effective time and a blank reason before any request', () => {
    const now = new Date('2026-11-12T10:00:00Z');
    const past = validateCancelForm({ wallTime: '2026-11-01T09:00', reason: 'x' }, 'Africa/Nairobi', null, now);
    expect(past.request).toBeUndefined();
    expect(past.errors.wallTime).toBeTruthy();
    const blank = validateCancelForm({ wallTime: '2026-12-01T09:00', reason: '  ' }, 'Africa/Nairobi', null, now);
    expect(blank.errors.reason).toBeTruthy();
    const ok = validateCancelForm({ wallTime: '2026-12-01T09:00', reason: 'ok' }, 'Africa/Nairobi', null, now);
    expect(ok.request?.effective_at).toBe('2026-12-01T09:00:00+03:00');
  });

  it('keeps one intent per content and subscription, also after an undone edit', () => {
    let n = 0;
    const mint = () => `intent-${++n}`;
    const minted = new Map<string, string>();
    const a = { base_version: 3, effective_at: '2026-12-01T09:00:00+03:00', reason: 'x' };
    const intent = (subscription: string, request: typeof a) =>
      intentForContent(minted, cancellationRequestKey(subscription, request), mint);
    expect(intent('s1', a)).toBe('intent-1');
    expect(intent('s1', { ...a })).toBe('intent-1');
    expect(intent('s1', { ...a, reason: 'y' })).toBe('intent-2');
    expect(intent('s1', a)).toBe('intent-1');
    expect(intent('s2', a)).toBe('intent-3');
  });

  it('formats exact decimal strings without float rounding', () => {
    expect(formatExactAmount('150000.000000', 'KES', 'en-US')).toBe('KES 150,000.00');
    expect(formatExactAmount('0.004000', 'USD', 'en-US')).toBe('USD 0.004');
    expect(formatExactAmount(1500 as unknown as string, 'KES', 'en-US')).toBeNull();
  });
});
