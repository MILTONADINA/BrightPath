import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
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
  isLoading: false,
  isTesting: null,
  loadError: null,
  mpesaConfigured: false,
  stripeConfigured: false,
  testMpesaConnection: vi.fn(),
  testStripeConnection: vi.fn(),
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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import PaymentGatewaySettingsPage from '@/pages/finance/PaymentGatewaySettingsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PaymentGatewaySettingsPage', () => {
  beforeEach(() => {
    mockHookReturn.isLoading = false;
    mockHookReturn.loadError = null;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<PaymentGatewaySettingsPage />);
    expect(container).toBeTruthy();
  });

  it('renders the ErrorState when the hook reports a loadError', () => {
    mockHookReturn.loadError = new Error('Network down');
    const { getByTestId } = wrap(<PaymentGatewaySettingsPage />);
    expect(getByTestId('errorstate')).toBeTruthy();
  });
});
