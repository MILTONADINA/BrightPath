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

const toastMock = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: toastMock }),
}));

const postMock = vi.fn().mockResolvedValue({ data: {} });
vi.mock('@/lib/backend-api', () => ({
  backendApi: { post: (...args: unknown[]) => postMock(...args), get: vi.fn().mockResolvedValue({ data: {} }) },
}));

vi.mock('@/lib/analytics', () => ({
  Analytics: {
    trackOnboardingStepCompleted: vi.fn().mockResolvedValue(undefined),
    trackIntegrationTestSucceeded: vi.fn().mockResolvedValue(undefined),
    trackIntegrationTestFailed: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div data-testid="card-content">{children}</div>,
  CardDescription: ({ children }: any) => <div data-testid="card-description">{children}</div>,
  CardHeader: ({ children }: any) => <div data-testid="card-header">{children}</div>,
  CardTitle: ({ children }: any) => <div data-testid="card-title">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} type={type}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: React.forwardRef((props: any, ref: any) => (
    <input data-testid="input" ref={ref} {...props} />
  )),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label data-testid="label" htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

import { AirtelMoneyIntegration } from '@/components/onboarding/steps/integrations/AirtelMoneyIntegration';
import { Analytics } from '@/lib/analytics';

const createQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement, qc = createQC()) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('AirtelMoneyIntegration', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders the card component', () => {
    wrap(<AirtelMoneyIntegration onComplete={vi.fn()} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders Airtel Money Integration title', () => {
    wrap(<AirtelMoneyIntegration onComplete={vi.fn()} />);
    expect(screen.getByTestId('card-title')).toBeTruthy();
  });

  it('renders card description about mobile money payments', () => {
    wrap(<AirtelMoneyIntegration onComplete={vi.fn()} />);
    expect(screen.getByTestId('card-description')).toBeTruthy();
  });

  it('renders Merchant ID label', () => {
    wrap(<AirtelMoneyIntegration onComplete={vi.fn()} />);
    const labels = screen.getAllByTestId('label');
    const merchantLabel = labels.find(l => l.getAttribute('for') === 'merchantId');
    expect(merchantLabel).toBeTruthy();
  });

  it('renders API Key label', () => {
    wrap(<AirtelMoneyIntegration onComplete={vi.fn()} />);
    const labels = screen.getAllByTestId('label');
    const apiKeyLabel = labels.find(l => l.getAttribute('for') === 'apiKey');
    expect(apiKeyLabel).toBeTruthy();
  });

  it('renders API Secret label', () => {
    wrap(<AirtelMoneyIntegration onComplete={vi.fn()} />);
    const labels = screen.getAllByTestId('label');
    const apiSecretLabel = labels.find(l => l.getAttribute('for') === 'apiSecret');
    expect(apiSecretLabel).toBeTruthy();
  });

  it('renders Test Connection and Save Configuration buttons', () => {
    wrap(<AirtelMoneyIntegration onComplete={vi.fn()} />);
    const buttons = screen.getAllByTestId('button');
    expect(buttons.length).toBeGreaterThanOrEqual(2);
  });

  it('saves the credentials, tags the onboarding analytics with the given correlationId and completes', async () => {
    const onComplete = vi.fn();
    wrap(<AirtelMoneyIntegration onComplete={onComplete} correlationId="corr-123" />);
    const inputs = screen.getAllByTestId('input') as HTMLInputElement[];
    const byId = (id: string) => inputs.find((i) => i.id === id)!;
    fireEvent.input(byId('merchantId'), { target: { value: 'M123' } });
    fireEvent.input(byId('apiKey'), { target: { value: 'client-id' } });
    fireEvent.input(byId('apiSecret'), { target: { value: 'client-secret' } });
    fireEvent.click(screen.getAllByTestId('button').find((b) => b.textContent?.includes('Save Configuration'))!);

    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(postMock).toHaveBeenCalledWith('/integrations/credentials', {
      type: 'payment',
      provider: 'airtel_money',
      credentials: expect.objectContaining({ merchant_id: 'M123', api_key: 'client-id', api_secret: 'client-secret' }),
    });
    expect(Analytics.trackOnboardingStepCompleted).toHaveBeenCalledWith(
      'integrations_airtel_money', expect.any(Number), 0, 'corr-123',
    );
  });

  it('renders environment select element', () => {
    wrap(<AirtelMoneyIntegration onComplete={vi.fn()} />);
    const envSelect = document.getElementById('environment');
    expect(envSelect).toBeTruthy();
  });

  it('renders alert about available countries', () => {
    wrap(<AirtelMoneyIntegration onComplete={vi.fn()} />);
    const alerts = screen.getAllByTestId('alert');
    expect(alerts.length).toBeGreaterThan(0);
  });

  const fillCreds = () => {
    const inputs = screen.getAllByTestId('input') as HTMLInputElement[];
    const byId = (id: string) => inputs.find((i) => i.id === id)!;
    fireEvent.input(byId('merchantId'), { target: { value: 'M123' } });
    fireEvent.input(byId('apiKey'), { target: { value: 'client-id' } });
    fireEvent.input(byId('apiSecret'), { target: { value: 'client-secret' } });
  };

  const clickTest = () => {
    const testBtn = screen
      .getAllByTestId('button')
      .find((b) => b.textContent?.includes('Test Connection'))!;
    fireEvent.click(testBtn);
  };

  it('Test Connection calls the real server-side probe endpoint (no fake success)', async () => {
    postMock.mockResolvedValueOnce({ data: { success: true, message: 'ok' } });
    wrap(<AirtelMoneyIntegration onComplete={vi.fn()} />);
    fillCreds();
    clickTest();

    await waitFor(() => expect(postMock).toHaveBeenCalled());
    const [url, body] = postMock.mock.calls[0];
    expect(url).toBe('/integrations/test/airtel');
    expect(body).toMatchObject({
      provider: 'airtel_money',
      credentials: { api_key: 'client-id', api_secret: 'client-secret' },
    });
  });

  it('shows a destructive toast when the probe reports success:false', async () => {
    postMock.mockResolvedValueOnce({ data: { success: false, error: 'bad creds' } });
    wrap(<AirtelMoneyIntegration onComplete={vi.fn()} />);
    fillCreds();
    clickTest();

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'destructive' }),
      ),
    );
  });
});
