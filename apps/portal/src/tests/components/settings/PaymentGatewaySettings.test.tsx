import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { MPesaSettings, StripeSettings } from '@/hooks/usePaymentGatewaySettings';

const pg = vi.hoisted(() => ({
  mpesaSettings: {} as MPesaSettings,
  stripeSettings: {} as StripeSettings,
  isLoading: false,
  isSaving: false,
  isTesting: null as 'mpesa' | 'stripe' | null,
  loadError: null as Error | null,
  mpesaConfigured: true,
  stripeConfigured: false,
  setMpesaSettings: vi.fn(),
  setStripeSettings: vi.fn(),
  saveMpesaSettings: vi.fn(() => Promise.resolve()),
  saveStripeSettings: vi.fn(() => Promise.resolve()),
  testMpesaConnection: vi.fn(() => Promise.resolve()),
  testStripeConnection: vi.fn(() => Promise.resolve()),
  reloadSettings: vi.fn(() => Promise.resolve()),
}));

vi.mock('@/hooks/usePaymentGatewaySettings', () => ({
  usePaymentGatewaySettings: () => pg,
}));

import { PaymentGatewaySettings } from '@/components/settings/PaymentGatewaySettings';

const mpesa: MPesaSettings = {
  shortcode: '174379',
  consumer_key: 'ck-1',
  consumer_secret: 'cs-1',
  passkey: 'pk-1',
  is_sandbox: true,
  is_enabled: true,
};
const stripe: StripeSettings = {
  secret_key: 'sk_test_1',
  publishable_key: 'pk_test_1',
  webhook_secret: 'whsec_1',
  is_test_mode: true,
  is_enabled: false,
};

beforeEach(() => {
  pg.mpesaSettings = mpesa;
  pg.stripeSettings = stripe;
  pg.isLoading = false;
  pg.isSaving = false;
  pg.isTesting = null;
  pg.loadError = null;
  pg.mpesaConfigured = true;
  pg.stripeConfigured = false;
  [pg.setMpesaSettings, pg.setStripeSettings, pg.saveMpesaSettings, pg.saveStripeSettings,
    pg.testMpesaConnection, pg.testStripeConnection, pg.reloadSettings].forEach((m) => m.mockClear());
});

describe('PaymentGatewaySettings', () => {
  it('shows only a spinner, never the editable form, while settings load', () => {
    pg.isLoading = true;
    render(<PaymentGatewaySettings />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Payment Gateway Configuration')).toBeNull();
    expect(screen.queryByRole('button', { name: /Save/ })).toBeNull();
  });

  it('on a read failure shows an alert with retry and hides Save so live credentials cannot be overwritten', () => {
    pg.loadError = new Error('settings GET failed');
    render(<PaymentGatewaySettings />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Failed to load payment gateway settings');
    expect(alert).toHaveTextContent('settings GET failed');
    expect(screen.queryByRole('button', { name: /Save/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(pg.reloadSettings).toHaveBeenCalledTimes(1);
  });

  it('prefills the M-Pesa tab from loaded settings with secrets masked', () => {
    render(<PaymentGatewaySettings />);
    expect(screen.getByText('Payment Gateway Configuration')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /M-Pesa/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Shortcode / Till Number')).toHaveValue('174379');
    const key = screen.getByLabelText('Consumer Key');
    expect(key).toHaveValue('ck-1');
    expect(key).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Consumer Secret')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Passkey')).toHaveAttribute('type', 'password');
  });

  it('editing the shortcode passes the full settings with only that field changed', () => {
    render(<PaymentGatewaySettings />);
    fireEvent.change(screen.getByLabelText('Shortcode / Till Number'), { target: { value: '600000' } });
    expect(pg.setMpesaSettings).toHaveBeenCalledWith({ ...mpesa, shortcode: '600000' });
  });

  it('saves and tests M-Pesa with the current settings', () => {
    render(<PaymentGatewaySettings />);
    fireEvent.click(screen.getByRole('button', { name: 'Save M-Pesa Settings' }));
    expect(pg.saveMpesaSettings).toHaveBeenCalledWith(mpesa);
    fireEvent.click(screen.getByRole('button', { name: 'Test Connection' }));
    expect(pg.testMpesaConnection).toHaveBeenCalledTimes(1);
  });

  it('disables Save while saving and Test Connection while testing', () => {
    pg.isSaving = true;
    pg.isTesting = 'mpesa';
    render(<PaymentGatewaySettings />);
    expect(screen.getByRole('button', { name: 'Save M-Pesa Settings' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Test Connection' })).toBeDisabled();
  });

  it('on the Stripe tab, Test Connection is disabled until Stripe is configured and Save sends the Stripe settings', () => {
    render(<PaymentGatewaySettings />);
    fireEvent.click(screen.getByRole('tab', { name: /Stripe/ }));
    expect(screen.getByLabelText('Secret Key')).toHaveValue('sk_test_1');
    expect(screen.getByLabelText('Webhook Secret')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'Test Connection' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Save Stripe Settings' }));
    expect(pg.saveStripeSettings).toHaveBeenCalledWith(stripe);
    expect(pg.saveMpesaSettings).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Publishable Key'), { target: { value: 'pk_live_2' } });
    expect(pg.setStripeSettings).toHaveBeenCalledWith({ ...stripe, publishable_key: 'pk_live_2' });
  });
});
