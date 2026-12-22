import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: vi.fn() }));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    post: vi.fn().mockResolvedValue({ data: { success: true, message: 'OK' } }),
    get: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children, ...rest }: any) => <div data-testid="card-content" {...rest}>{children}</div>,
  CardDescription: ({ children }: any) => <div data-testid="card-description">{children}</div>,
  CardHeader: ({ children }: any) => <div data-testid="card-header">{children}</div>,
  CardTitle: ({ children, ...rest }: any) => <div data-testid="card-title" {...rest}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label data-testid="label" htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, id }: any) => (
    <input
      data-testid="switch"
      type="checkbox"
      id={id}
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
    />
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

import { StripeIntegration } from '@/components/onboarding/steps/integrations/StripeIntegration';
import { backendApi } from '@/lib/backend-api';

const createQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement, qc = createQC()) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('StripeIntegration', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders the card component', () => {
    wrap(<StripeIntegration />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders Stripe Card Payments title', () => {
    wrap(<StripeIntegration />);
    expect(screen.getByTestId('card-title')).toBeTruthy();
  });

  it('renders card description about card payments', () => {
    wrap(<StripeIntegration />);
    expect(screen.getByTestId('card-description')).toBeTruthy();
  });

  it('renders Secret Key label', () => {
    wrap(<StripeIntegration />);
    const labels = screen.getAllByTestId('label');
    const secretKeyLabel = labels.find(l => l.getAttribute('for') === 'stripe-secret-key');
    expect(secretKeyLabel).toBeTruthy();
  });

  it('renders Publishable Key label', () => {
    wrap(<StripeIntegration />);
    const labels = screen.getAllByTestId('label');
    const pubKeyLabel = labels.find(l => l.getAttribute('for') === 'stripe-publishable-key');
    expect(pubKeyLabel).toBeTruthy();
  });

  it('renders Webhook Secret label', () => {
    wrap(<StripeIntegration />);
    const labels = screen.getAllByTestId('label');
    const webhookLabel = labels.find(l => l.getAttribute('for') === 'stripe-webhook-secret');
    expect(webhookLabel).toBeTruthy();
  });

  it('renders Test Mode label', () => {
    wrap(<StripeIntegration />);
    const labels = screen.getAllByTestId('label');
    const testModeLabel = labels.find(l => l.getAttribute('for') === 'stripe-test-mode');
    expect(testModeLabel).toBeTruthy();
  });

  it('renders Test Mode switch checked by default', () => {
    wrap(<StripeIntegration />);
    const switchEl = screen.getByTestId('switch') as HTMLInputElement;
    expect(switchEl.checked).toBe(true);
  });

  it('renders Test Connection button', () => {
    wrap(<StripeIntegration />);
    const buttons = screen.getAllByTestId('button');
    const testBtn = buttons.find(b => b.textContent?.includes('Test Connection'));
    expect(testBtn).toBeTruthy();
  });

  it('renders Save & Continue button', () => {
    wrap(<StripeIntegration />);
    const buttons = screen.getAllByTestId('button');
    const saveBtn = buttons.find(b => b.textContent?.includes('Save & Continue'));
    expect(saveBtn).toBeTruthy();
  });

  it('renders Stripe Dashboard link alert', () => {
    wrap(<StripeIntegration />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('renders test card hint text', () => {
    wrap(<StripeIntegration />);
    expect(screen.getByText(/4242 4242 4242 4242/)).toBeTruthy();
  });

  it('does not save or complete when Save & Continue is clicked without both keys', () => {
    const onComplete = vi.fn();
    wrap(<StripeIntegration onComplete={onComplete} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save & Continue' }));
    expect(backendApi.post).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('saves the entered Stripe credentials to /integrations/credentials and then calls onComplete', async () => {
    const onComplete = vi.fn();
    const { container } = wrap(<StripeIntegration onComplete={onComplete} />);
    const field = (id: string) => container.querySelector(`#${id}`) as HTMLInputElement;
    fireEvent.change(field('stripe-secret-key'), { target: { value: 'sk_test_1' } });
    fireEvent.change(field('stripe-publishable-key'), { target: { value: 'pk_test_1' } });
    fireEvent.change(field('stripe-webhook-secret'), { target: { value: 'whsec_1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save & Continue' }));
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(backendApi.post).toHaveBeenCalledWith('/integrations/credentials', {
      type: 'stripe',
      provider: 'stripe',
      credentials: { secret_key: 'sk_test_1', publishable_key: 'pk_test_1', webhook_secret: 'whsec_1', is_test_mode: true },
    });
  });
});
