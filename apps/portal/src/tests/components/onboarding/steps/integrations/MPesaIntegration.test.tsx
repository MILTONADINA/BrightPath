import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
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

import { MPesaIntegration } from '@/components/onboarding/steps/integrations/MPesaIntegration';

const createQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement, qc = createQC()) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('MPesaIntegration', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders without crashing', () => {
    const { container } = wrap(
      <MPesaIntegration onComplete={vi.fn()} correlationId="test-corr" />
    );
    expect(container).toBeTruthy();
  });

  it('renders the card component', () => {
    wrap(<MPesaIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders M-Pesa Configuration title', () => {
    wrap(<MPesaIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('card-title')).toBeTruthy();
  });

  it('renders card description', () => {
    wrap(<MPesaIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('card-description')).toBeTruthy();
  });

  it('renders Sandbox toggle switch', () => {
    wrap(<MPesaIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('switch')).toBeTruthy();
  });

  it('renders sandbox switch checked by default', () => {
    wrap(<MPesaIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const switchEl = screen.getByTestId('switch') as HTMLInputElement;
    expect(switchEl.checked).toBe(true);
  });

  it('renders Business Shortcode label', () => {
    wrap(<MPesaIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const labels = screen.getAllByTestId('label');
    const shortcodeLabel = labels.find(l => l.getAttribute('for') === 'shortcode');
    expect(shortcodeLabel).toBeTruthy();
  });

  it('renders Consumer Key label', () => {
    wrap(<MPesaIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const labels = screen.getAllByTestId('label');
    const ckLabel = labels.find(l => l.getAttribute('for') === 'consumerKey');
    expect(ckLabel).toBeTruthy();
  });

  it('renders Consumer Secret label', () => {
    wrap(<MPesaIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const labels = screen.getAllByTestId('label');
    const csLabel = labels.find(l => l.getAttribute('for') === 'consumerSecret');
    expect(csLabel).toBeTruthy();
  });

  it('renders Passkey label', () => {
    wrap(<MPesaIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const labels = screen.getAllByTestId('label');
    const passkeyLabel = labels.find(l => l.getAttribute('for') === 'passkey');
    expect(passkeyLabel).toBeTruthy();
  });

  it('renders Test Connection and Save Settings buttons', () => {
    wrap(<MPesaIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const buttons = screen.getAllByTestId('button');
    expect(buttons.length).toBeGreaterThanOrEqual(2);
  });

  it('renders Safaricom developer portal alert', () => {
    wrap(<MPesaIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });
});
