/**
 * F0123 — a failed payment-gateway settings READ must never be rendered as
 * "no gateway configured". The fallback form is seeded with empty credentials
 * and `is_enabled: false`; saving it during a read outage writes
 * `is_active: false` over a live gateway and stops payment collection.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

const hook = vi.hoisted(() => ({ state: null as unknown as Record<string, unknown> }));

vi.mock('@/hooks/usePaymentGatewaySettings', () => ({
  usePaymentGatewaySettings: () => hook.state,
}));

import { PaymentGatewaySettings } from '@/components/settings/PaymentGatewaySettings';

const saveMpesaSettings = vi.fn();
const saveStripeSettings = vi.fn();
const reloadSettings = vi.fn();

// Distinctly tagged fixture: a value only reachable from a SUCCESSFUL read.
const LOADED_SHORTCODE = 'SHORTCODE-FROM-SERVER-778899';

const baseState = (overrides: Record<string, unknown> = {}) => ({
  mpesaSettings: {
    shortcode: LOADED_SHORTCODE,
    consumer_key: 'consumer-key-fixture',
    consumer_secret: 'consumer-secret-fixture',
    passkey: 'passkey-fixture',
    is_sandbox: false,
    is_enabled: true,
  },
  stripeSettings: {
    secret_key: 'stripe-secret-fixture',
    publishable_key: 'stripe-publishable-fixture',
    webhook_secret: 'stripe-webhook-fixture',
    is_test_mode: false,
    is_enabled: true,
  },
  isLoading: false,
  isSaving: false,
  isTesting: null,
  loadError: null,
  mpesaConfigured: true,
  stripeConfigured: true,
  setMpesaSettings: vi.fn(),
  setStripeSettings: vi.fn(),
  saveMpesaSettings,
  saveStripeSettings,
  testMpesaConnection: vi.fn(),
  testStripeConnection: vi.fn(),
  reloadSettings,
  ...overrides,
});

describe('PaymentGatewaySettings load-error handling', () => {
  beforeEach(() => {
    saveMpesaSettings.mockClear();
    saveStripeSettings.mockClear();
    reloadSettings.mockClear();
    hook.state = baseState();
  });

  it('REGRESSION: a failed settings read renders an error, not the blank fallback form', () => {
    hook.state = baseState({
      loadError: new Error('Request failed with status code 503'),
      mpesaSettings: {
        shortcode: '',
        consumer_key: '',
        consumer_secret: '',
        passkey: '',
        is_sandbox: true,
        is_enabled: false,
      },
      mpesaConfigured: false,
      stripeConfigured: false,
    });

    render(<PaymentGatewaySettings />);

    expect(screen.getByText('Failed to load payment gateway settings')).toBeInTheDocument();
    expect(screen.getByText('Request failed with status code 503')).toBeInTheDocument();
    // The savable form must not exist while the stored config is unknown.
    expect(screen.queryByRole('button', { name: /Save M-Pesa Settings/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Save Stripe Settings/i })).toBeNull();
    expect(screen.queryByText('Shortcode / Till Number')).toBeNull();
  });

  it('REGRESSION: the load error offers a retry that re-reads the settings', () => {
    hook.state = baseState({ loadError: new Error('Network Error') });

    render(<PaymentGatewaySettings />);

    expect(reloadSettings).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(reloadSettings).toHaveBeenCalledTimes(1);
  });

  it('PRESERVATION: a successful read still renders the form and saves the loaded settings', () => {
    render(<PaymentGatewaySettings />);

    expect(screen.queryByText('Failed to load payment gateway settings')).toBeNull();
    const save = screen.getByRole('button', { name: /Save M-Pesa Settings/i });
    fireEvent.click(save);

    expect(saveMpesaSettings).toHaveBeenCalledTimes(1);
    expect(saveMpesaSettings.mock.calls[0][0]).toMatchObject({
      shortcode: LOADED_SHORTCODE,
      is_enabled: true,
    });
  });

  it('PRESERVATION: the loading state stays a spinner, not an error', () => {
    hook.state = baseState({ isLoading: true, loadError: null });

    render(<PaymentGatewaySettings />);

    expect(screen.queryByText('Failed to load payment gateway settings')).toBeNull();
    expect(screen.queryByRole('button', { name: /Save M-Pesa Settings/i })).toBeNull();
    expect(document.querySelector('.MuiCircularProgress-root')).not.toBeNull();
  });
});
