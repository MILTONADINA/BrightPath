/**
 * Tests for AfricanPaymentGatewayIntegration component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── Auth context mock ─────────────────────────────────────────────────────────
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { tenant_id: 'tenant-abc', school_id: 'school-1' },
    user: { id: 'user-1' },
  }),
}));

// ── Lib mocks ─────────────────────────────────────────────────────────────────
vi.mock('@/lib/backend-api', () => ({
  backendApi: { post: vi.fn().mockResolvedValue({ data: {} }) },
}));

vi.mock('@/lib/analytics', () => ({
  Analytics: {
    trackOnboardingStepCompleted: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), log: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

// ── Child tab component mocks ─────────────────────────────────────────────────
vi.mock('@/components/onboarding/steps/integrations/FlutterwaveTabContent', () => ({
  FlutterwaveTabContent: ({ onSubmit, onTestConnection, isLoading, isTestingConnection }: {
    onSubmit: (data: unknown) => void;
    onTestConnection: () => void;
    isLoading: boolean;
    isTestingConnection: boolean;
  }) =>
    React.createElement('div', { 'data-testid': 'flutterwave-tab' },
      React.createElement('button', {
        'data-testid': 'flw-test-btn',
        onClick: onTestConnection,
        disabled: isTestingConnection || isLoading,
      }, 'Test Connection'),
      React.createElement('button', {
        'data-testid': 'flw-save-btn',
        onClick: () => onSubmit({ publicKey: 'PK', secretKey: 'SK', encryptionKey: 'EK', environment: 'test' }),
        disabled: isLoading || isTestingConnection,
      }, 'Save Configuration'),
    ),
}));

vi.mock('@/components/onboarding/steps/integrations/PaystackTabContent', () => ({
  PaystackTabContent: ({ onSubmit, onTestConnection, isLoading, isTestingConnection }: {
    onSubmit: (data: unknown) => void;
    onTestConnection: () => void;
    isLoading: boolean;
    isTestingConnection: boolean;
  }) =>
    React.createElement('div', { 'data-testid': 'paystack-tab' },
      React.createElement('button', {
        'data-testid': 'ps-test-btn',
        onClick: onTestConnection,
        disabled: isTestingConnection || isLoading,
      }, 'Test Paystack'),
      React.createElement('button', {
        'data-testid': 'ps-save-btn',
        onClick: () => onSubmit({ publicKey: 'PK', secretKey: 'SK', environment: 'test' }),
        disabled: isLoading || isTestingConnection,
      }, 'Save Paystack'),
    ),
}));

// ── UI mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'card' }, children),
  CardContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardDescription: ({ children }: { children: React.ReactNode }) => React.createElement('p', {}, children),
  CardHeader: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h3', {}, children),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange }: {
    children: React.ReactNode; value: string; onValueChange: (v: string) => void;
  }) =>
    React.createElement('div', { 'data-testid': 'tabs', 'data-value': value, onClick: () => {} }, children),
  TabsList: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'tabs-list' }, children),
  TabsTrigger: ({ children, value, onClick }: {
    children: React.ReactNode; value: string; onClick?: () => void;
  }) =>
    React.createElement('button', { 'data-testid': `tab-trigger-${value}`, onClick }, children),
  TabsContent: ({ children, value }: { children: React.ReactNode; value: string }) =>
    React.createElement('div', { 'data-testid': `tab-content-${value}` }, children),
}));

// ── Schema / form mocks — react-hook-form is real, schema is stubbed ──────────
vi.mock('@/components/onboarding/steps/integrations/paymentGatewaySchemas', () => {
  const { z } = require('zod');
  return {
    flutterwaveSchema: z.object({
      environment: z.string(),
      publicKey: z.string().min(1),
      secretKey: z.string().min(1),
      encryptionKey: z.string().min(1),
    }),
    paystackSchema: z.object({
      environment: z.string(),
      publicKey: z.string().min(1),
      secretKey: z.string().min(1),
    }),
  };
});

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

  it('renders card description', () => {
    renderComponent();
    expect(screen.getByText(/Accept card payments and multiple African payment methods/)).toBeTruthy();
  });

  it('renders Tabs component', () => {
    renderComponent();
    expect(screen.getByTestId('tabs')).toBeTruthy();
  });

  it('renders Flutterwave tab trigger', () => {
    renderComponent();
    expect(screen.getByTestId('tab-trigger-flutterwave')).toBeTruthy();
    expect(screen.getByText('Flutterwave')).toBeTruthy();
  });

  it('renders Paystack tab trigger', () => {
    renderComponent();
    expect(screen.getByTestId('tab-trigger-paystack')).toBeTruthy();
    expect(screen.getByText('Paystack')).toBeTruthy();
  });

  it('renders flutterwave tab content', () => {
    renderComponent();
    expect(screen.getByTestId('tab-content-flutterwave')).toBeTruthy();
  });

  it('renders paystack tab content', () => {
    renderComponent();
    expect(screen.getByTestId('tab-content-paystack')).toBeTruthy();
  });

  it('renders FlutterwaveTabContent within flutterwave tab', () => {
    renderComponent();
    expect(screen.getByTestId('flutterwave-tab')).toBeTruthy();
  });

  it('renders PaystackTabContent within paystack tab', () => {
    renderComponent();
    expect(screen.getByTestId('paystack-tab')).toBeTruthy();
  });

  it('Test Connection button is rendered in Flutterwave tab', () => {
    renderComponent();
    expect(screen.getByTestId('flw-test-btn')).toBeTruthy();
  });

  it('Save Configuration button is rendered in Flutterwave tab', () => {
    renderComponent();
    expect(screen.getByTestId('flw-save-btn')).toBeTruthy();
  });

  it('Test Connection button is not disabled initially', () => {
    renderComponent();
    const testBtn = screen.getByTestId('flw-test-btn');
    expect(testBtn.hasAttribute('disabled')).toBe(false);
  });

  it('renders without correlationId without crashing', () => {
    expect(() => renderComponent({ correlationId: undefined })).not.toThrow();
  });
});
