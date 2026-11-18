/**
 * Tests for IntegrationsStep component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── UI component mocks ──────────────────────────────────────────────────────
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'tabs' }, children),
  TabsList: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'tabs-list' }, children),
  TabsTrigger: ({ children, value }: { children: React.ReactNode; value: string }) =>
    React.createElement('button', { 'data-testid': `tab-${value}` }, children),
  TabsContent: ({ children, value }: { children: React.ReactNode; value: string }) =>
    React.createElement('div', { 'data-testid': `tab-content-${value}` }, children),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'card' }, children),
  CardContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'card-content' }, children),
  CardDescription: ({ children }: { children: React.ReactNode }) => React.createElement('p', {}, children),
  CardHeader: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h3', {}, children),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant }: { children: React.ReactNode; onClick?: () => void; variant?: string }) =>
    React.createElement('button', { onClick, 'data-variant': variant }, children),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: { children: React.ReactNode; variant?: string }) =>
    React.createElement('span', { 'data-testid': 'badge', 'data-variant': variant }, children),
}));

// ── Integration child mocks ──────────────────────────────────────────────────
vi.mock('@/components/onboarding/steps/integrations/MPesaIntegration', () => ({
  MPesaIntegration: ({ onComplete }: { onComplete: () => void }) =>
    React.createElement('div', { 'data-testid': 'mpesa-integration' },
      React.createElement('button', { onClick: onComplete }, 'Complete MPesa'),
    ),
}));

vi.mock('@/components/onboarding/steps/integrations/SMSIntegration', () => ({
  SMSIntegration: ({ onComplete }: { onComplete: () => void }) =>
    React.createElement('div', { 'data-testid': 'sms-integration' },
      React.createElement('button', { onClick: onComplete }, 'Complete SMS'),
    ),
}));

vi.mock('@/components/onboarding/steps/integrations/WhatsAppIntegration', () => ({
  WhatsAppIntegration: ({ onComplete }: { onComplete: () => void }) =>
    React.createElement('div', { 'data-testid': 'whatsapp-integration' },
      React.createElement('button', { onClick: onComplete }, 'Complete WhatsApp'),
    ),
}));

vi.mock('@/components/onboarding/steps/integrations/EmailIntegration', () => ({
  EmailIntegration: ({ onComplete }: { onComplete: () => void }) =>
    React.createElement('div', { 'data-testid': 'email-integration' },
      React.createElement('button', { onClick: onComplete }, 'Complete Email'),
    ),
}));

vi.mock('@/components/onboarding/steps/integrations/StripeIntegration', () => ({
  StripeIntegration: ({ onComplete }: { onComplete: () => void }) =>
    React.createElement('div', { 'data-testid': 'stripe-integration' },
      React.createElement('button', { onClick: onComplete }, 'Complete Stripe'),
    ),
}));

vi.mock('@/components/onboarding/steps/integrations/BankAccountIntegration', () => ({
  BankAccountIntegration: ({ onComplete }: { onComplete: () => void }) =>
    React.createElement('div', { 'data-testid': 'bank-integration' },
      React.createElement('button', { onClick: onComplete }, 'Complete Bank'),
    ),
}));

vi.mock('@/components/onboarding/steps/integrations/AirtelMoneyIntegration', () => ({
  AirtelMoneyIntegration: ({ onComplete }: { onComplete: () => void }) =>
    React.createElement('div', { 'data-testid': 'airtel-integration' },
      React.createElement('button', { onClick: onComplete }, 'Complete Airtel'),
    ),
}));

vi.mock('@/components/onboarding/steps/integrations/MTNMoMoIntegration', () => ({
  MTNMoMoIntegration: ({ onComplete }: { onComplete: () => void }) =>
    React.createElement('div', { 'data-testid': 'mtn-integration' },
      React.createElement('button', { onClick: onComplete }, 'Complete MTN'),
    ),
}));

vi.mock('@/components/onboarding/steps/integrations/AfricanPaymentGatewayIntegration', () => ({
  AfricanPaymentGatewayIntegration: ({ onComplete }: { onComplete: () => void }) =>
    React.createElement('div', { 'data-testid': 'african-payment-integration' },
      React.createElement('button', { onClick: onComplete }, 'Complete African Payment'),
    ),
}));

import { IntegrationsStep } from '@/components/onboarding/steps/IntegrationsStep';

describe('IntegrationsStep', () => {
  let queryClient: QueryClient;
  const mockOnNext = vi.fn();
  const mockOnSkip = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderComponent = (props = {}) =>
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
            React.createElement(IntegrationsStep, {
              onNext: mockOnNext,
              onSkip: mockOnSkip,
              correlationId: 'test-corr-id',
              stepNumber: 1,
              totalSteps: 1,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders Connect Integrations heading', () => {
    renderComponent();
    expect(screen.getByText('Connect Integrations')).toBeTruthy();
  });

  it('renders all integration badges', () => {
    renderComponent();
    const badges = screen.getAllByTestId('badge');
    expect(badges.length).toBeGreaterThan(0);
  });

  it('renders MPesa integration tab content', () => {
    renderComponent();
    expect(screen.getByTestId('mpesa-integration')).toBeTruthy();
  });

  it('renders Continue button', () => {
    renderComponent();
    expect(screen.getByText('Continue')).toBeTruthy();
  });

  it('calls onNext when Continue is clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Continue'));
    expect(mockOnNext).toHaveBeenCalledOnce();
  });

  it('renders Skip for Now button when onSkip provided', () => {
    renderComponent();
    expect(screen.getByText('Skip for Now')).toBeTruthy();
  });

  it('calls onSkip when Skip for Now clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Skip for Now'));
    expect(mockOnSkip).toHaveBeenCalledOnce();
  });

  it('does not render Skip for Now when onSkip is not provided', () => {
    renderComponent({ onSkip: undefined });
    expect(screen.queryByText('Skip for Now')).toBeNull();
  });

  it('labels the initial status as session-only rather than stored truth', () => {
    renderComponent();
    expect(screen.getByText('No integrations configured in this session')).toBeTruthy();
  });

  it('updates count after completing an integration', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Complete MPesa'));
    expect(screen.getByText(/1 of 9 integrations configured/)).toBeTruthy();
  });
});
