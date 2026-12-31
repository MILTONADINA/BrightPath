/**
 * Feature 36 FR-018c: the owner sees a recorded cancellation with the date
 * access changes and can withdraw it until then.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ backendApi: { post: vi.fn(), get: vi.fn() } }));
const factor = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/backend-api', () => api);
vi.mock('@/lib/web-session/session-mode', () => ({ isBffSessionMode: () => true }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ requestStepUp: factor.request }),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isLoading: false, getCurrentTenantId: () => 'tenant-1' }),
}));

import { CancelServicePage } from '../OwnerServicePage';

const recorded = (effective_at: string) => ({
  data: {
    tenant_id: 'tenant-1',
    tenant_name: 'Hillside',
    subscription_id: '33333333-3333-4333-8333-333333333333',
    scheduled: { id: 'c1', effective_at, billing_stop_state: 'pending' },
  },
});

async function open() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CancelServicePage />
    </QueryClientProvider>
  );
  await userEvent.click(screen.getByRole('button', { name: 'Confirm identity' }));
}

describe('owner withdraws a cancellation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    factor.request.mockResolvedValue(true);
    api.backendApi.post.mockResolvedValue({ data: { state: 'withdrawn', billing_stop_state: 'stopped' } });
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('withdraws before the effective date and says billing had stopped', async () => {
    api.backendApi.get.mockResolvedValue(recorded('2099-01-01T00:00:00.000Z'));
    await open();
    expect(await screen.findByText(/Access changes on/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Withdraw cancellation' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }));
    expect(await screen.findByText(/Cancellation withdrawn/)).toBeTruthy();
    expect(screen.getByText(/Billing had already been stopped/)).toBeTruthy();
    expect(api.backendApi.post.mock.calls[0][0]).toBe(
      '/platform/tenants/tenant-1/cancellations/c1/withdraw'
    );
  });

  it('warns when the answer reports a stop already under way', async () => {
    api.backendApi.get.mockResolvedValue(recorded('2099-01-01T00:00:00.000Z'));
    api.backendApi.post.mockResolvedValue({ data: { state: 'withdrawn', billing_stop_state: 'indeterminate' } });
    await open();
    await userEvent.click(await screen.findByRole('button', { name: 'Withdraw cancellation' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }));
    expect(await screen.findByText(/stop was already under way/)).toBeTruthy();
  });

  it('offers no withdrawal once it has taken effect', async () => {
    api.backendApi.get.mockResolvedValue(recorded('2020-01-01T00:00:00.000Z'));
    await open();
    expect(await screen.findByText(/took effect on/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Withdraw cancellation' })).toBeNull();
  });
});
