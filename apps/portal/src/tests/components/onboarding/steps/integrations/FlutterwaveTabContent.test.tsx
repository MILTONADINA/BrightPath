import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: vi.fn() }));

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

import { FlutterwaveTabContent } from '@/components/onboarding/steps/integrations/FlutterwaveTabContent';
import type { FlutterwaveForm } from '@/components/onboarding/steps/integrations/paymentGatewaySchemas';

const flutterwaveSchema = z.object({
  publicKey: z.string(),
  secretKey: z.string(),
  encryptionKey: z.string(),
  environment: z.enum(['test', 'live']),
});

const createQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function TestWrapper({
  isLoading = false,
  isTestingConnection = false,
  onSubmit = vi.fn(),
  onTestConnection = vi.fn(),
}: {
  isLoading?: boolean;
  isTestingConnection?: boolean;
  onSubmit?: (data: FlutterwaveForm) => void;
  onTestConnection?: () => void;
}) {
  const form = useForm<FlutterwaveForm>({
    resolver: zodResolver(flutterwaveSchema),
    defaultValues: { publicKey: '', secretKey: '', encryptionKey: '', environment: 'test' },
  });

  return (
    <FlutterwaveTabContent
      form={form}
      onSubmit={onSubmit}
      onTestConnection={onTestConnection}
      isLoading={isLoading}
      isTestingConnection={isTestingConnection}
    />
  );
}

const wrap = (ui: React.ReactElement, qc = createQC()) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('FlutterwaveTabContent', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders without crashing', () => {
    const { container } = wrap(<TestWrapper />);
    expect(container).toBeTruthy();
  });

  it('renders Flutterwave supports alert', () => {
    wrap(<TestWrapper />);
    const alerts = screen.getAllByTestId('alert');
    expect(alerts.length).toBeGreaterThan(0);
  });

  it('renders Environment label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const envLabel = labels.find(l => l.getAttribute('for') === 'flw-environment');
    expect(envLabel).toBeTruthy();
  });

  it('renders Public Key label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const pkLabel = labels.find(l => l.getAttribute('for') === 'flw-publicKey');
    expect(pkLabel).toBeTruthy();
  });

  it('renders Secret Key label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const skLabel = labels.find(l => l.getAttribute('for') === 'flw-secretKey');
    expect(skLabel).toBeTruthy();
  });

  it('renders Encryption Key label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const ekLabel = labels.find(l => l.getAttribute('for') === 'flw-encryptionKey');
    expect(ekLabel).toBeTruthy();
  });

  it('renders Test Connection button', () => {
    wrap(<TestWrapper />);
    const buttons = screen.getAllByTestId('button');
    const testBtn = buttons.find(b => b.textContent?.includes('Test Connection'));
    expect(testBtn).toBeTruthy();
  });

  it('renders Save Configuration button', () => {
    wrap(<TestWrapper />);
    const buttons = screen.getAllByTestId('button');
    const saveBtn = buttons.find(b => b.textContent?.includes('Save Configuration'));
    expect(saveBtn).toBeTruthy();
  });

  it('disables Test Connection button when isTestingConnection is true', () => {
    wrap(<TestWrapper isTestingConnection={true} />);
    const buttons = screen.getAllByTestId('button');
    const testBtn = buttons.find(b => b.textContent?.includes('Test Connection'));
    expect(testBtn?.hasAttribute('disabled')).toBe(true);
  });

  it('disables Save Configuration button when isLoading is true', () => {
    wrap(<TestWrapper isLoading={true} />);
    const buttons = screen.getAllByTestId('button');
    const saveBtn = buttons.find(b => b.textContent?.includes('Save Configuration'));
    expect(saveBtn?.hasAttribute('disabled')).toBe(true);
  });

  it('renders signup link for Flutterwave', () => {
    wrap(<TestWrapper />);
    const descriptions = screen.getAllByTestId('alert-description');
    const signupDesc = descriptions.find(d => d.textContent?.includes("Don't have Flutterwave credentials"));
    expect(signupDesc).toBeTruthy();
  });

  it('renders environment select element', () => {
    wrap(<TestWrapper />);
    const envSelect = document.getElementById('flw-environment');
    expect(envSelect).toBeTruthy();
  });
});
