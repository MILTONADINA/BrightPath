/**
 * Tests for AfricanPaymentGatewayIntegration component
 *
 * Flutterwave & Paystack are hidden behind a "Coming soon" state because there
 * are no initiate-flutterwave / initiate-paystack edge functions, so a school
 * must not be able to configure a gateway that cannot process payments. These
 * tests assert the disabled/coming-soon presentation rather than any credential
 * entry or save flow.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── UI mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'card' }, children),
  CardContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardDescription: ({ children }: { children: React.ReactNode }) => React.createElement('p', {}, children),
  CardHeader: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h3', {}, children),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'alert' }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: { children: React.ReactNode }) => React.createElement('span', { 'data-testid': 'badge' }, children),
}));

import { AfricanPaymentGatewayIntegration } from '@/components/onboarding/steps/integrations/AfricanPaymentGatewayIntegration';

describe('AfricanPaymentGatewayIntegration', () => {
  let queryClient: QueryClient;
  const mockOnComplete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderComponent = (props: { correlationId?: string } = {}) =>
    render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(AfricanPaymentGatewayIntegration, {
              onComplete: mockOnComplete,
              correlationId: 'test-corr-id',
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders African Payment Gateways heading', () => {
    renderComponent();
    expect(screen.getByText('African Payment Gateways')).toBeTruthy();
  });

  it('shows a "Coming soon" badge', () => {
    renderComponent();
    expect(screen.getByTestId('badge').textContent).toMatch(/Coming soon/i);
  });

  it('renders the coming-soon alert explaining Flutterwave/Paystack are unavailable', () => {
    renderComponent();
    expect(screen.getByTestId('alert')).toBeTruthy();
    expect(screen.getByText(/Flutterwave and Paystack are coming soon/i)).toBeTruthy();
  });

  it('directs schools to the supported gateways instead', () => {
    renderComponent();
    expect(screen.getByText(/M-Pesa, Airtel Money, MTN MoMo and Stripe/i)).toBeTruthy();
  });

  it('does NOT render any credential entry or save controls', () => {
    renderComponent();
    expect(screen.queryByText(/Save Configuration/i)).toBeNull();
    expect(screen.queryByText(/Test Connection/i)).toBeNull();
    expect(screen.queryByPlaceholderText(/FLWPUBK/i)).toBeNull();
    expect(screen.queryByPlaceholderText(/pk_test/i)).toBeNull();
  });

  it('renders without correlationId without crashing', () => {
    expect(() => renderComponent({ correlationId: undefined })).not.toThrow();
  });
});
