import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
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
    post: vi.fn().mockResolvedValue({ data: { success: true } }),
    get: vi.fn().mockResolvedValue({ data: {} }),
  },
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
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label data-testid="label" htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children, ...rest }: any) => <div data-testid="alert-description" {...rest}>{children}</div>,
}));

import { MTNMoMoIntegration } from '@/components/onboarding/steps/integrations/MTNMoMoIntegration';
import { backendApi } from '@/lib/backend-api';

const createQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement, qc = createQC()) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('MTNMoMoIntegration', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders without crashing', () => {
    const { container } = wrap(
      <MTNMoMoIntegration onComplete={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders the card component', () => {
    wrap(<MTNMoMoIntegration onComplete={vi.fn()} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders MTN Mobile Money Integration title', () => {
    wrap(<MTNMoMoIntegration onComplete={vi.fn()} />);
    expect(screen.getByTestId('card-title')).toBeTruthy();
  });

  it('renders card description', () => {
    wrap(<MTNMoMoIntegration onComplete={vi.fn()} />);
    expect(screen.getByTestId('card-description')).toBeTruthy();
  });

  it('renders environment select', () => {
    wrap(<MTNMoMoIntegration onComplete={vi.fn()} />);
    const envSelect = document.getElementById('environment');
    expect(envSelect).toBeTruthy();
  });

  it('renders product select', () => {
    wrap(<MTNMoMoIntegration onComplete={vi.fn()} />);
    const productSelect = document.getElementById('product');
    expect(productSelect).toBeTruthy();
  });

  it('renders Subscription Key label', () => {
    wrap(<MTNMoMoIntegration onComplete={vi.fn()} />);
    const labels = screen.getAllByTestId('label');
    const subKeyLabel = labels.find(l => l.getAttribute('for') === 'subscriptionKey');
    expect(subKeyLabel).toBeTruthy();
  });

  it('renders API User label', () => {
    wrap(<MTNMoMoIntegration onComplete={vi.fn()} />);
    const labels = screen.getAllByTestId('label');
    const apiUserLabel = labels.find(l => l.getAttribute('for') === 'apiUser');
    expect(apiUserLabel).toBeTruthy();
  });

  it('renders API Key label', () => {
    wrap(<MTNMoMoIntegration onComplete={vi.fn()} />);
    const labels = screen.getAllByTestId('label');
    const apiKeyLabel = labels.find(l => l.getAttribute('for') === 'apiKey');
    expect(apiKeyLabel).toBeTruthy();
  });

  it('keeps the unsupported credential probe disabled and makes no validation claim', () => {
    wrap(<MTNMoMoIntegration onComplete={vi.fn()} />);
    const probe = screen.getByText('Test Connection (Unavailable)');
    expect(probe).toHaveProperty('disabled', true);
    expect(screen.getByRole('status').textContent).toMatch(/cannot verify MTN credentials yet/i);
    fireEvent.click(probe);
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('renders available countries alert', () => {
    wrap(<MTNMoMoIntegration onComplete={vi.fn()} />);
    const alerts = screen.getAllByTestId('alert');
    expect(alerts.length).toBeGreaterThan(0);
  });

  it('renders MTN MoMo developer link alert', () => {
    wrap(<MTNMoMoIntegration onComplete={vi.fn()} />);
    const descriptions = screen.getAllByTestId('alert-description');
    const mtmDesc = descriptions.find(d => d.textContent?.includes("Don't have MTN MoMo credentials"));
    expect(mtmDesc).toBeTruthy();
  });

  it('accepts correlationId prop', () => {
    const { container } = wrap(
      <MTNMoMoIntegration onComplete={vi.fn()} correlationId="corr-456" />
    );
    expect(container).toBeTruthy();
  });
});
