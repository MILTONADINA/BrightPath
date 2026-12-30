import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import SubscriptionActivationDialog from '@/pages/tenancy-lifecycle/platform/SubscriptionActivationDialog';
import TrialStartDialog from '@/pages/tenancy-lifecycle/platform/TrialStartDialog';
import EntitlementSuspensionDialog from '@/pages/tenancy-lifecycle/platform/EntitlementSuspensionDialog';
import TenantCancellationDialog from '@/pages/tenancy-lifecycle/platform/TenantCancellationDialog';
import { mountGuarded, unloadPrevented } from './guard-test-helper';
import { stayInDialog } from './dialog-round2-helper';
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ runWithStepUp: (_purpose: string, action: () => Promise<unknown>) => action() }),
}));
const subscription = '33333333-3333-4333-8333-333333333333';
const offer = {
  id: 'offer-1', offer_key: 'test-offer', version: 1, plan_code: 'school', eligible_tenant_id: 'tenant-1',
  cohort: null, country_code: 'KE', currency: 'KES', price_amount: '10', billing_period: 'month',
  tax_code: 'none', tax_rate: '0', entitlements: {}, trial_days: 10, trial_conversion: 'none', terms_ref: 'terms-1',
  valid_from: '2020-01-01T00:00:00Z', valid_to: '2099-01-01T00:00:00Z', state: 'approved',
  authored_by: 'author', approved_by: 'approver', approved_at: '2020-01-01T00:00:00Z',
};
beforeEach(() => {
  vi.stubGlobal('crypto', webcrypto);
  api.get.mockReset().mockResolvedValue({ data: { items: [offer], next_cursor: null } });
  api.post.mockReset().mockRejectedValueOnce(new Error('Refused')).mockResolvedValueOnce({ data: { id: 'receipt-1', state: 'active' } });
});
afterEach(() => { vi.unstubAllGlobals(); });
for (const family of ['activation', 'trial', 'suspend', 'lift', 'cancel'] as const) {
  it(`${family}: refusal keeps fields and intercepts every leave, confirmed receipt releases`, async () => {
    const close = vi.fn(); const done = vi.fn();
    const props = { open: true, tenantId: 'tenant-1', tenantName: 'Test school', onClose: close, onDone: done };
    const element = family === 'activation' ? <SubscriptionActivationDialog {...props} />
      : family === 'trial' ? <TrialStartDialog {...props} />
        : family === 'cancel' ? <TenantCancellationDialog {...props} />
          : <EntitlementSuspensionDialog {...props} mode={family} suspensionId={subscription} />;
    mountGuarded(<QueryClientProvider client={new QueryClient()}>{element}</QueryClientProvider>);
    expect(unloadPrevented()).toBe(false);
    if (family === 'activation' || family === 'trial') {
      fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Approved offer/ }));
      fireEvent.click(await screen.findByRole('option', { name: /test-offer v1/ }));
      if (family === 'activation') fireEvent.change(screen.getByLabelText(/Collection evidence reference/), { target: { value: 'receipt-ref-1' } });
    } else {
      fireEvent.change(screen.getByLabelText(/^Subscription id/), { target: { value: subscription } });
      fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Keep this reason' } });
      if (family === 'suspend') {
        fireEvent.change(screen.getByLabelText(/^Entitlement keys/), { target: { value: 'school.test' } });
        fireEvent.change(screen.getByLabelText(/^Approved operation map version/), { target: { value: '1' } });
      }
      if (family === 'cancel') fireEvent.change(screen.getByLabelText(/^Approved cancellation policy version/), { target: { value: '1' } });
    }
    const literal = family === 'activation' || family === 'trial' ? 'test-offer v1' : 'Test school';
    fireEvent.change(screen.getByLabelText('Confirmation'), { target: { value: literal } });
    expect(unloadPrevented()).toBe(true);
    const submit = family === 'activation' ? 'Activate terms' : family === 'trial' ? 'Start trial'
      : family === 'suspend' ? 'Suspend entitlements' : family === 'lift' ? 'Lift suspension' : 'Cancel service';
    fireEvent.click(screen.getByRole('button', { name: submit }));
    await screen.findByRole('alert');
    await stayInDialog(family === 'cancel' ? 'Keep service' : 'Cancel');
    expect(close).not.toHaveBeenCalled(); expect(done).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Confirmation')).toHaveValue(literal);
    expect(unloadPrevented()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: submit }));
    await waitFor(() => expect(done).toHaveBeenCalledWith({ id: 'receipt-1', state: 'active' }));
    expect(api.post.mock.calls[1]).toEqual(api.post.mock.calls[0]);
    await waitFor(() => expect(unloadPrevented()).toBe(false));
  });
}
