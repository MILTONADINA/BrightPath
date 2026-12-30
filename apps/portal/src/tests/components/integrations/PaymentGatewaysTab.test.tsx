import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { PaymentGateway } from '@/lib/api/financial';

const gw = vi.hoisted(() => ({
  gateways: undefined as PaymentGateway[] | undefined,
  isLoading: false,
  error: null as Error | null,
  refetch: vi.fn(),
  toggleGateway: vi.fn(),
}));

vi.mock('@/hooks/usePaymentGateways', () => ({
  usePaymentGateways: () => ({
    gateways: gw.gateways,
    isLoading: gw.isLoading,
    error: gw.error,
    refetch: gw.refetch,
    toggleGateway: gw.toggleGateway,
  }),
}));

import { PaymentGatewaysTab } from '@/components/integrations/PaymentGatewaysTab';

function gateway(over: Partial<PaymentGateway>): PaymentGateway {
  return {
    id: 'g-1',
    name: 'Gateway',
    provider: 'mpesa',
    type: 'mpesa',
    is_configured: true,
    is_enabled: true,
    is_active: true,
    is_test_mode: false,
    created_at: '2026-01-01T00:00:00Z',
    ...over,
  };
}

const mpesa = gateway({ id: 'g-mpesa', type: 'mpesa', is_enabled: true });
const stripe = gateway({ id: 'g-stripe', type: 'stripe', provider: 'stripe', is_enabled: false, is_active: false });

function row(name: string): HTMLElement {
  const label = screen.getByText(name);
  const container = label.parentElement?.parentElement?.parentElement;
  if (!container) throw new Error(`row for ${name} not found`);
  return container;
}

beforeEach(() => {
  gw.gateways = [mpesa, stripe];
  gw.isLoading = false;
  gw.error = null;
  gw.refetch.mockReset();
  gw.toggleGateway.mockReset();
});

describe('PaymentGatewaysTab', () => {
  it('shows a loading message and no gateway rows while gateways load', () => {
    gw.isLoading = true;
    gw.gateways = undefined;
    render(<PaymentGatewaysTab />);
    expect(screen.getByText('Loading payment gateways...')).toBeInTheDocument();
    expect(screen.queryByText('M-Pesa')).toBeNull();
  });

  it('shows the error state with a working retry instead of the gateway list when the read fails', () => {
    gw.error = new Error('gateways read failed');
    render(<PaymentGatewaysTab />);
    expect(screen.queryByText('Payment Gateways')).toBeNull();
    expect(screen.queryByText('M-Pesa')).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    expect(gw.refetch).toHaveBeenCalledTimes(1);
  });

  it('marks every provider Not Configured with a disabled Set Up control when none are configured', () => {
    gw.gateways = [];
    render(<PaymentGatewaysTab />);
    expect(screen.getAllByText('Not Configured')).toHaveLength(5);
    expect(screen.queryByRole('switch')).toBeNull();
    const setUp = screen.getAllByRole('button', { name: /Set Up/ });
    expect(setUp).toHaveLength(5);
    setUp.forEach((b) => expect(b).toBeDisabled());
  });

  it('labels an enabled gateway Active, a disabled one Configured, and the rest Not Configured', () => {
    render(<PaymentGatewaysTab />);
    expect(within(row('M-Pesa')).getByText('Active')).toBeInTheDocument();
    expect(within(row('Stripe')).getByText('Configured')).toBeInTheDocument();
    expect(within(row('PayPal')).getByText('Not Configured')).toBeInTheDocument();
    expect(within(row('M-Pesa')).getByRole('switch')).toBeChecked();
    expect(within(row('Stripe')).getByRole('switch')).not.toBeChecked();
    expect(within(row('PayPal')).queryByRole('switch')).toBeNull();
  });

  it('toggling a switch calls toggleGateway with that gateway id and the new state', () => {
    render(<PaymentGatewaysTab />);
    fireEvent.click(within(row('Stripe')).getByRole('switch'));
    expect(gw.toggleGateway).toHaveBeenCalledTimes(1);
    expect(gw.toggleGateway).toHaveBeenCalledWith({ id: 'g-stripe', is_active: true });
    fireEvent.click(within(row('M-Pesa')).getByRole('switch'));
    expect(gw.toggleGateway).toHaveBeenLastCalledWith({ id: 'g-mpesa', is_active: false });
  });
});
