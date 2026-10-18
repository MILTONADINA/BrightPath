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

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

import { SMSIntegration } from '@/components/onboarding/steps/integrations/SMSIntegration';

const createQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement, qc = createQC()) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('SMSIntegration', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders without crashing', () => {
    const { container } = wrap(
      <SMSIntegration onComplete={vi.fn()} correlationId="test-corr" />
    );
    expect(container).toBeTruthy();
  });

  it('renders the card component', () => {
    wrap(<SMSIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders SMS Configuration title', () => {
    wrap(<SMSIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('card-title')).toBeTruthy();
  });

  it('renders card description', () => {
    wrap(<SMSIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('card-description')).toBeTruthy();
  });

  it('renders API Key label', () => {
    wrap(<SMSIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const labels = screen.getAllByTestId('label');
    const apiKeyLabel = labels.find(l => l.getAttribute('for') === 'apiKey');
    expect(apiKeyLabel).toBeTruthy();
  });

  it('renders Sender ID label', () => {
    wrap(<SMSIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const labels = screen.getAllByTestId('label');
    const senderLabel = labels.find(l => l.getAttribute('for') === 'senderId');
    expect(senderLabel).toBeTruthy();
  });

  it('renders Test Phone Number label', () => {
    wrap(<SMSIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const labels = screen.getAllByTestId('label');
    const testPhoneLabel = labels.find(l => l.getAttribute('for') === 'testPhone');
    expect(testPhoneLabel).toBeTruthy();
  });

  it('renders test message textarea', () => {
    wrap(<SMSIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('textarea')).toBeTruthy();
  });

  it('renders Send Test SMS button', () => {
    wrap(<SMSIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const buttons = screen.getAllByTestId('button');
    const testBtn = buttons.find(b => b.textContent?.includes('Send Test SMS'));
    expect(testBtn).toBeTruthy();
  });

  it('renders Save Settings button', () => {
    wrap(<SMSIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const buttons = screen.getAllByTestId('button');
    const saveBtn = buttons.find(b => b.textContent?.includes('Save Settings'));
    expect(saveBtn).toBeTruthy();
  });

  it('renders SMS provider hint alert', () => {
    wrap(<SMSIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('renders multiple inputs for api key and sender id', () => {
    wrap(<SMSIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const inputs = screen.getAllByTestId('input');
    expect(inputs.length).toBeGreaterThanOrEqual(2);
  });
});
