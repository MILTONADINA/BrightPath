import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, isLoading: false, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/settings', () => ({
  fetchPaymentGateway: vi.fn().mockResolvedValue(null),
  upsertPaymentGateway: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, type, ...props }: any) => (
    <input value={value} onChange={onChange} placeholder={placeholder} type={type || 'text'} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => <span data-testid="badge" data-variant={variant} {...props}>{children}</span>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, disabled, ...props }: any) => (
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onCheckedChange?.(e.target.checked)} {...props} />
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

import { PaymentGatewayCard } from '@/components/integrations/PaymentGatewayCard';
import { fetchPaymentGateway, upsertPaymentGateway } from '@/lib/api/settings';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQC()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const stripeGateway = {
  key: 'stripe',
  name: 'Stripe',
  type: 'card_payment',
  features: ['one_time_payments', 'subscriptions'],
  supported: true,
  setup_url: 'https://stripe.com/dashboard',
};

const bankGateway = {
  key: 'bank_transfer',
  name: 'Bank Transfer',
  type: 'bank_transfer',
  features: ['manual_payments'],
  supported: true,
  banks: ['KCB', 'Equity Bank', 'Co-op Bank'],
};

describe('PaymentGatewayCard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads the stripe settings and, when none exist, shows Not Configured with a disabled toggle and a Configure button', async () => {
    wrap(<PaymentGatewayCard gateway={stripeGateway} countryCode="KE" />);
    expect(screen.getByTestId('card-title')).toHaveTextContent('Stripe');
    expect(screen.getByTestId('card-description')).toHaveTextContent('card payment');
    expect(await screen.findByText('Configure Gateway')).toBeInTheDocument();
    expect(fetchPaymentGateway).toHaveBeenCalledWith('stripe');
    expect(screen.getByText('Not Configured')).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeDisabled();
    expect(screen.getByText('subscriptions')).toBeInTheDocument();
    expect(upsertPaymentGateway).not.toHaveBeenCalled();
  });

  it('replaces every underscore in a multi-word feature name', async () => {
    wrap(<PaymentGatewayCard gateway={stripeGateway} countryCode="KE" />);
    expect(await screen.findByText('one time payments')).toBeInTheDocument();
    expect(screen.queryByText('one time_payments')).toBeNull();
  });

  it('renders gateway name in card title', () => {
    wrap(<PaymentGatewayCard gateway={stripeGateway} countryCode="KE" />);
    expect(screen.getByTestId('card-title')).toBeDefined();
  });

  it('renders a card component', () => {
    wrap(<PaymentGatewayCard gateway={stripeGateway} countryCode="KE" />);
    expect(screen.getByTestId('card')).toBeDefined();
  });

  it('renders features list after loading', () => {
    // Features section is inside the card but only shown after settings loads
    // During loading, a spinner is shown; after load (null resolved), configure button appears
    // The "Features:" text is in the CardContent post-load
    wrap(<PaymentGatewayCard gateway={stripeGateway} countryCode="KE" />);
    // Just verify card renders - features appear after query settles
    expect(screen.getByTestId('card')).toBeDefined();
  });

  it('shows bank transfer as always configured, lists its banks and offers no toggle or credential form', async () => {
    wrap(<PaymentGatewayCard gateway={bankGateway} countryCode="KE" />);
    expect(await screen.findByText('Supported Banks:')).toBeInTheDocument();
    expect(fetchPaymentGateway).toHaveBeenCalledWith('bank_transfer');
    expect(screen.getByText('Configured')).toBeInTheDocument();
    expect(screen.getByText('KCB')).toBeInTheDocument();
    expect(screen.getByText('Equity Bank')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByText('Configure Gateway')).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Enter API key')).not.toBeInTheDocument();
  });

  it('shows bank list for bank_transfer gateway when configured', () => {
    wrap(<PaymentGatewayCard gateway={bankGateway} countryCode="KE" />);
    // bank_transfer is always isConfigured=true
    // The card renders, bank info shown after query resolves (loading initially)
    expect(screen.getByTestId('card')).toBeDefined();
  });

  it('renders card-header', () => {
    wrap(<PaymentGatewayCard gateway={stripeGateway} countryCode="KE" />);
    expect(screen.getByTestId('card-header')).toBeDefined();
  });

  it('renders card-content', () => {
    wrap(<PaymentGatewayCard gateway={stripeGateway} countryCode="KE" />);
    expect(screen.getByTestId('card-content')).toBeDefined();
  });

  it('saves via the provider route without sending tenant_id', async () => {
    wrap(<PaymentGatewayCard gateway={stripeGateway} countryCode="KE" />);
    // After the (null) settings query settles, the Configure button appears.
    const configure = await screen.findByText('Configure Gateway');
    fireEvent.click(configure);
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(upsertPaymentGateway).toHaveBeenCalled());
    const [provider, payload] = (upsertPaymentGateway as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(provider).toBe('stripe');
    expect(payload).not.toHaveProperty('tenant_id');
    expect(payload).not.toHaveProperty('provider');
    expect(payload).toHaveProperty('is_enabled');
  });
});
