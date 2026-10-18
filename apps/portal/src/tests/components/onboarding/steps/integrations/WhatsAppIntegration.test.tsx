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

import { WhatsAppIntegration } from '@/components/onboarding/steps/integrations/WhatsAppIntegration';

const createQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement, qc = createQC()) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('WhatsAppIntegration', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders without crashing', () => {
    const { container } = wrap(
      <WhatsAppIntegration onComplete={vi.fn()} correlationId="test-corr" />
    );
    expect(container).toBeTruthy();
  });

  it('renders the card component', () => {
    wrap(<WhatsAppIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders WhatsApp Business Configuration title', () => {
    wrap(<WhatsAppIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('card-title')).toBeTruthy();
  });

  it('renders card description', () => {
    wrap(<WhatsAppIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('card-description')).toBeTruthy();
  });

  it('renders WhatsApp Business Account ID label', () => {
    wrap(<WhatsAppIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const labels = screen.getAllByTestId('label');
    const businessIdLabel = labels.find(l => l.getAttribute('for') === 'businessId');
    expect(businessIdLabel).toBeTruthy();
  });

  it('renders Access Token label', () => {
    wrap(<WhatsAppIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const labels = screen.getAllByTestId('label');
    const accessTokenLabel = labels.find(l => l.getAttribute('for') === 'accessToken');
    expect(accessTokenLabel).toBeTruthy();
  });

  it('renders Phone Number ID label', () => {
    wrap(<WhatsAppIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const labels = screen.getAllByTestId('label');
    const phoneNumberIdLabel = labels.find(l => l.getAttribute('for') === 'phoneNumberId');
    expect(phoneNumberIdLabel).toBeTruthy();
  });

  it('renders Test Phone Number label', () => {
    wrap(<WhatsAppIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const labels = screen.getAllByTestId('label');
    const testPhoneLabel = labels.find(l => l.getAttribute('for') === 'testPhone');
    expect(testPhoneLabel).toBeTruthy();
  });

  it('renders test message textarea', () => {
    wrap(<WhatsAppIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('textarea')).toBeTruthy();
  });

  it('renders Send Test Message button', () => {
    wrap(<WhatsAppIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const buttons = screen.getAllByTestId('button');
    const testBtn = buttons.find(b => b.textContent?.includes('Send Test Message'));
    expect(testBtn).toBeTruthy();
  });

  it('renders Save Settings button', () => {
    wrap(<WhatsAppIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const buttons = screen.getAllByTestId('button');
    const saveBtn = buttons.find(b => b.textContent?.includes('Save Settings'));
    expect(saveBtn).toBeTruthy();
  });

  it('renders Meta Business Suite alert', () => {
    wrap(<WhatsAppIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('renders multiple inputs for business id, access token, phone number id', () => {
    wrap(<WhatsAppIntegration onComplete={vi.fn()} correlationId="test-corr" />);
    const inputs = screen.getAllByTestId('input');
    expect(inputs.length).toBeGreaterThanOrEqual(3);
  });
});
