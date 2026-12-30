import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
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
    mockHookReturn.mpesaSettings = { shortcode: '', consumer_key: '', consumer_secret: '', passkey: '', is_sandbox: true, is_enabled: false };
    mockHookReturn.mpesaConfigured = false;
    mockHookReturn.testMpesaConnection = vi.fn();
  });

  it('shows both gateways disabled, sandbox/test mode, unconfigured, with Test Connection disabled', () => {
    const { getAllByText, getByText } = wrap(<PaymentGatewaySettingsPage />);
    expect(getAllByText('Disabled')).toHaveLength(2);
    expect(getAllByText('No')).toHaveLength(2);
    expect(getAllByText('Sandbox')).toHaveLength(2);
    expect(getByText('M-Pesa Configuration')).toBeTruthy();
    const testButtons = getAllByText('Test Connection');
    expect(testButtons).toHaveLength(2);
    testButtons.forEach((b) => expect(b).toHaveAttribute('disabled'));
  });

  it('masks a configured M-Pesa consumer key to its last four characters and tests the M-Pesa connection on click', () => {
    // Assemble the twelve-character masking fixture with its four-digit suffix at runtime.
    mockHookReturn.mpesaSettings = { shortcode: '174379', consumer_key: ['abcd', 'efgh', '1234'].join(''), consumer_secret: 's', passkey: 'p', is_sandbox: false, is_enabled: true };
    mockHookReturn.mpesaConfigured = true;
    const { getByText, getAllByText, queryByText } = wrap(<PaymentGatewaySettingsPage />);
    expect(getByText('174379')).toBeTruthy();
    expect(getByText('****1234')).toBeTruthy();
    expect(queryByText(/abcdefgh/)).toBeNull();
    expect(getByText('Enabled')).toBeTruthy();
    expect(getByText('Production')).toBeTruthy();
    const [mpesaTest] = getAllByText('Test Connection');
    expect(mpesaTest).not.toHaveAttribute('disabled');
    fireEvent.click(mpesaTest);
    expect(mockHookReturn.testMpesaConnection).toHaveBeenCalledTimes(1);
  });

  it('renders the ErrorState when the hook reports a loadError', () => {
    mockHookReturn.loadError = new Error('Network down');
    const { getByTestId } = wrap(<PaymentGatewaySettingsPage />);
    expect(getByTestId('errorstate')).toBeTruthy();
  });
});
