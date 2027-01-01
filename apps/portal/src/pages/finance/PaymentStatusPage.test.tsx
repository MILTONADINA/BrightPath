import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/components/DashboardLayout', () => ({ DashboardLayout: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
import PaymentStatusPage from './PaymentStatusPage';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';

const row = {
  reference: 'ref-1', payment_id: 'p1', method: 'mpesa', status: 'pending',
  receipt_number: 'RCT-1', initiated_at: '2026-01-01T08:00:00.000Z', updated_at: '2026-01-01T08:00:00.000Z',
};

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><PaymentStatusPage /></QueryClientProvider>);
}

describe('J076 payment status screen', () => {
  beforeEach(() => {
    api.get.mockReset();
  });

  it('lists initiations and checks one without a typed reference', async () => {
    api.get.mockImplementation(async (path: string) =>
      path === '/payments/initiations'
        ? { data: { items: [row], next_cursor: null } }
        : { data: { ...row, status: 'completed' } });
    mount();
    expect(await screen.findByText('Pending')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Check status of RCT-1' }));
    expect(await screen.findByText('Completed')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/payments/status/ref-1');
  });

  it('shows a failed read as failed, never as no payments', async () => {
    api.get.mockRejectedValue(new Error('down'));
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/No mobile-money payments/)).not.toBeInTheDocument();
  });
});

describe('J076 menu entry', () => {
  const offered = (ids: string[]) =>
    filterNavigation(
      buildNavigationItems(() => true, 'development'),
      { status: 'ready', admitted: new Set(ids), fetchedAtMs: Date.now() },
      { mode: 'development' },
    ).items.map((item) => item.href);

  it('is shown to a holder of the stored grant and to nobody without it', () => {
    expect(offered(['finance.payment_status.read'])).toContain('/finance/payment-status');
    expect(offered(['BP-GRANT-REVOKE-001'])).not.toContain('/finance/payment-status');
  });
});
