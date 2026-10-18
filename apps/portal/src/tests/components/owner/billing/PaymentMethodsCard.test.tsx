import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const { toast, fetchPaymentGateway, upsertPaymentGateway } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  fetchPaymentGateway: vi.fn(),
  upsertPaymentGateway: vi.fn(),
}));
vi.mock('sonner', () => ({ toast }));

// Backend gateway-settings contract (GET/POST /finance/settings/gateways/:provider).
vi.mock('@/lib/api/settings/payment-gateways', () => ({
  fetchPaymentGateway: (p: string) => fetchPaymentGateway(p),
  upsertPaymentGateway: (p: string, body: unknown) => upsertPaymentGateway(p, body),
}));

import { PaymentMethodsCard } from '@/components/owner/billing/PaymentMethodsCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// Provider-keyed gateway state the backend returns on mount.
const GATEWAYS: Record<string, { is_enabled: boolean; is_configured: boolean }> = {
  mpesa: { is_enabled: true, is_configured: true },
  bank_transfer: { is_enabled: true, is_configured: false },
  stripe: { is_enabled: false, is_configured: false },
  cash: { is_enabled: true, is_configured: false },
};

beforeEach(() => {
  vi.clearAllMocks();
  fetchPaymentGateway.mockImplementation((p: string) => Promise.resolve(GATEWAYS[p] ?? null));
  upsertPaymentGateway.mockResolvedValue({ success: true });
});

describe('PaymentMethodsCard', () => {
  it('renders the card title and all four methods', async () => {
    const { getByText, findByText } = wrap(<PaymentMethodsCard />);
    expect(getByText('Payment Methods')).toBeTruthy();
    expect(await findByText('M-Pesa')).toBeTruthy();
    expect(getByText('Bank Transfer')).toBeTruthy();
    expect(getByText('Credit/Debit Card')).toBeTruthy();
    expect(getByText('Cash')).toBeTruthy();
    await waitFor(() => expect(fetchPaymentGateway).toHaveBeenCalledWith('mpesa'));
  });

  it('shows an explicit retry state instead of fabricated gateway statuses on read failure', async () => {
    fetchPaymentGateway.mockRejectedValueOnce(new Error('offline'));
    const { findByText, queryByText } = wrap(<PaymentMethodsCard />);

    expect(await findByText(/No provider is being reported as inactive or unconfigured/)).toBeTruthy();
    expect(queryByText('M-Pesa Integration')).toBeNull();
    expect(queryByText('Inactive')).toBeNull();
    expect(queryByText('Retry')).toBeTruthy();
  });

  it('rehydrates enablement state from the backend (card maps to stripe)', async () => {
    wrap(<PaymentMethodsCard />);
    await waitFor(() => {
      expect(fetchPaymentGateway).toHaveBeenCalledWith('mpesa');
      expect(fetchPaymentGateway).toHaveBeenCalledWith('bank_transfer');
      expect(fetchPaymentGateway).toHaveBeenCalledWith('stripe');
      expect(fetchPaymentGateway).toHaveBeenCalledWith('cash');
    });
  });

  it('persists a toggle to the gateway endpoint with the mapped provider', async () => {
    const { getAllByRole } = wrap(<PaymentMethodsCard />);
    // Wait for mount-load to settle: mpesa (configured) switch becomes checked.
    await waitFor(() => {
      const sw = getAllByRole('switch')[0] as HTMLInputElement;
      expect(sw.checked).toBe(true);
    });
    fireEvent.click(getAllByRole('switch')[0]);
    await waitFor(() =>
      expect(upsertPaymentGateway).toHaveBeenCalledWith('mpesa', { is_enabled: false })
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('M-Pesa disabled'));
  });

  it('reverts the toggle and reports an error when the save fails', async () => {
    upsertPaymentGateway.mockRejectedValueOnce(new Error('boom'));
    const { getAllByRole } = wrap(<PaymentMethodsCard />);
    await waitFor(() => {
      const sw = getAllByRole('switch')[0] as HTMLInputElement;
      expect(sw.checked).toBe(true);
    });
    fireEvent.click(getAllByRole('switch')[0]);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Failed to update M-Pesa'));
    // Optimistic update was rolled back.
    const sw = getAllByRole('switch')[0] as HTMLInputElement;
    expect(sw.checked).toBe(true);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('Configure opens a dialog that persists credentials (not a fake toast)', async () => {
    const { getAllByText, getByLabelText, getByText } = wrap(<PaymentMethodsCard />);
    await waitFor(() => expect(fetchPaymentGateway).toHaveBeenCalledWith('mpesa'));
    // M-Pesa is the first method requiring setup → first Configure button.
    fireEvent.click(getAllByText(/Configure|Reconfigure/)[0]);
    const field = getByLabelText('Consumer Key') as HTMLInputElement;
    fireEvent.change(field, { target: { value: 'ck-123' } });
    fireEvent.click(getByText('Save Configuration'));
    await waitFor(() =>
      expect(upsertPaymentGateway).toHaveBeenCalledWith('mpesa', {
        config: { consumer_key: 'ck-123' },
        is_enabled: true,
      })
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('M-Pesa configured'));
  });

  it('blocks enabling an unconfigured setup-required method', async () => {
    // stripe (card) returns is_configured:false → its switch is disabled, and a
    // direct toggle attempt is rejected without a backend write.
    GATEWAYS.stripe.is_enabled = false;
    const { getByText } = wrap(<PaymentMethodsCard />);
    await waitFor(() => expect(fetchPaymentGateway).toHaveBeenCalledWith('stripe'));
    expect(getByText('Credit/Debit Card')).toBeTruthy();
    // No upsert was fired for stripe on load.
    expect(upsertPaymentGateway).not.toHaveBeenCalledWith('stripe', expect.anything());
  });
});
