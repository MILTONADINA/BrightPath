/** Feature 36 FR-018c AC1, AC4: the school sees what was scheduled and what stays. */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  backendApi: api,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isLoading: false, getCurrentTenantId: () => 'tenant-1' }),
}));
vi.mock('../OwnerStepUpGate', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));

import { CancelServicePage } from '../OwnerServicePage';

const AT = '2031-01-01T00:00:00.000Z';
const REVIEW = {
  tenant_id: 'tenant-1', tenant_name: 'Alpha', subscription_id: '11111111-1111-4111-8111-111111111111',
  policy_version: 7, earliest_effective_at: AT, notice_ends_at: AT, appeal_ends_at: AT,
  retained_paths: ['export'], scheduled: null,
};
const app = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CancelServicePage />
    </QueryClientProvider>,
  );

describe('Cancel service', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it('states a scheduled cancellation and offers no second one', async () => {
    api.get.mockResolvedValue({
      data: {
        ...REVIEW,
        policy_version: null,
        scheduled: {
          policy_version: 7, effective_at: AT, notice_ends_at: AT, appeal_ends_at: AT,
          reactivation_eligible_until: AT, retained_paths: ['export', 'billing_dispute'],
          billing_stop_state: 'pending',
        },
      },
    });
    app();
    const notice = await screen.findByRole('status');
    expect(notice).toHaveTextContent('policy version 7');
    expect(notice).toHaveTextContent('Data export stays open');
    expect(notice).toHaveTextContent('billing dispute');
    expect(screen.queryByRole('button', { name: /cancellation/i })).toBeNull();
    expect(api.get).toHaveBeenCalledWith('/platform/tenants/tenant-1/cancellations');
  });

  it('says so when the service has already ended', async () => {
    api.get.mockRejectedValue({ response: { status: 403, data: { error: { code: 'TENANT.SERVICE.CANCELLED' } } } });
    app();
    expect(await screen.findByText(/Service has been cancelled/)).toBeTruthy();
  });

  it('sends one intent for one content, also after the dialog is reopened', async () => {
    api.get.mockResolvedValue({ data: REVIEW });
    api.post.mockRejectedValue(new Error('the answer was lost'));
    vi.setSystemTime(new Date('2030-06-01T10:00:00Z'));
    app();
    const send = async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Review cancellation' }));
      const dialog = within(await screen.findByRole('dialog'));
      fireEvent.change(dialog.getByLabelText(/Reason/), { target: { value: 'Closing school' } });
      fireEvent.change(dialog.getByRole('textbox', { name: /confirm|Alpha/i }), { target: { value: 'Alpha' } });
      fireEvent.click(dialog.getByRole('button', { name: 'Cancel service' }));
      await dialog.findByRole('alert', { name: '' }).catch(() => undefined);
      fireEvent.click(dialog.getByRole('button', { name: 'Keep service' }));
      const discard = screen.queryByRole('button', { name: /discard|leave/i });
      if (discard) fireEvent.click(discard);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    };
    await send();
    await send();
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
    vi.useRealTimers();
  });
});
