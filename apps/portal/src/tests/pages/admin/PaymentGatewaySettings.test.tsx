import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const mockHookReturn: any = {
  mpesaSettings: { shortcode: '', consumer_key: '', consumer_secret: '', passkey: '', is_sandbox: true, is_enabled: false },
  stripeSettings: { secret_key: '', publishable_key: '', webhook_secret: '', is_test_mode: true, is_enabled: false },
  setMpesaSettings: vi.fn(),
  setStripeSettings: vi.fn(),
  saveMpesaSettings: vi.fn(),
  saveStripeSettings: vi.fn(),
  testMpesaConnection: vi.fn(),
  testStripeConnection: vi.fn(),
  isLoading: false,
  isSaving: false,
  isTesting: null,
  mpesaConfigured: false,
  stripeConfigured: false,
  loadError: null,
};

vi.mock('@/hooks/usePaymentGatewaySettings', () => ({
  usePaymentGatewaySettings: () => mockHookReturn,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => <div data-testid="switch" {...props}>{children}</div>
}));

vi.mock('@/pages/admin/StripeSettingsTab', () => ({
  StripeSettingsTab: (props: any) => <div data-testid="StripeSettingsTab">{props.children || 'StripeSettingsTab'}</div>
}));

import PaymentGatewaySettings from '@/pages/admin/PaymentGatewaySettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PaymentGatewaySettings', () => {
  beforeEach(() => {
    mockHookReturn.isLoading = false;
    mockHookReturn.loadError = null;
  });

  it('shows both gateways as disabled and not configured, and saves the current M-Pesa settings', () => {
    mockHookReturn.saveMpesaSettings.mockClear();
    const { getByTestId, getAllByText, getByText, queryByTestId } = wrap(<PaymentGatewaySettings />);
    expect(getByTestId('pageheader').getAttribute('title')).toBe('Payment Gateway Settings');
    expect(getAllByText('Disabled')).toHaveLength(2);
    expect(getAllByText('Not configured')).toHaveLength(2);
    expect(queryByTestId('errorstate')).toBeNull();

    fireEvent.click(getByText('Save M-Pesa Settings'));
    expect(mockHookReturn.saveMpesaSettings).toHaveBeenCalledWith(mockHookReturn.mpesaSettings);
  });

  it('renders the ErrorState when the hook reports a loadError', () => {
    mockHookReturn.loadError = new Error('Network down');
    const { getByTestId } = wrap(<PaymentGatewaySettings />);
    expect(getByTestId('errorstate')).toBeTruthy();
  });
});
