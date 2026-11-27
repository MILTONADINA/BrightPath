import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodFormResolver } from '@/lib/forms/zodFormResolver';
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

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

import { EmailTestSection } from '@/components/onboarding/steps/integrations/EmailTestSection';

// Schema matching the component's EmailFormFields interface
const emailFormSchema = z.object({
  smtpHost: z.string(),
  smtpPort: z.string(),
  smtpUsername: z.string(),
  smtpPassword: z.string(),
  fromEmail: z.string(),
  fromName: z.string(),
  testEmail: z.string(),
  testSubject: z.string(),
  testMessage: z.string(),
});

type EmailFormFields = z.infer<typeof emailFormSchema>;

const createQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

// Wrapper component that provides form context
function TestWrapper({ testResult = null, isTesting = false, isSaving = false, onTest = vi.fn() }: any) {
  const { register, formState: { errors } } = useForm<EmailFormFields>({
    resolver: zodFormResolver(emailFormSchema),
    defaultValues: {
      smtpHost: '',
      smtpPort: '587',
      smtpUsername: '',
      smtpPassword: '',
      fromEmail: '',
      fromName: '',
      testEmail: '',
      testSubject: 'Test Email',
      testMessage: 'This is a test message.',
    },
  });

  return (
    <EmailTestSection
      register={register}
      errors={errors}
      testResult={testResult}
      isTesting={isTesting}
      isSaving={isSaving}
      onTest={onTest}
    />
  );
}

const wrap = (ui: React.ReactElement, qc = createQC()) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('EmailTestSection', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders without crashing', () => {
    const { container } = wrap(<TestWrapper />);
    expect(container).toBeTruthy();
  });

  it('renders Test Email Address label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const testEmailLabel = labels.find(l => l.getAttribute('for') === 'testEmail');
    expect(testEmailLabel).toBeTruthy();
  });

  it('renders Subject label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const subjectLabel = labels.find(l => l.getAttribute('for') === 'testSubject');
    expect(subjectLabel).toBeTruthy();
  });

  it('renders Message label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const messageLabel = labels.find(l => l.getAttribute('for') === 'testMessage');
    expect(messageLabel).toBeTruthy();
  });

  it('renders test message textarea', () => {
    wrap(<TestWrapper />);
    expect(screen.getByTestId('textarea')).toBeTruthy();
  });

  it('renders Send Test Email button', () => {
    wrap(<TestWrapper />);
    const buttons = screen.getAllByTestId('button');
    const testBtn = buttons.find(b => b.textContent?.includes('Send Test Email'));
    expect(testBtn).toBeTruthy();
  });

  it('renders Save Settings button', () => {
    wrap(<TestWrapper />);
    const buttons = screen.getAllByTestId('button');
    const saveBtn = buttons.find(b => b.textContent?.includes('Save Settings'));
    expect(saveBtn).toBeTruthy();
  });

  it('Send Test Email button is disabled when isTesting is true', () => {
    wrap(<TestWrapper isTesting={true} />);
    const buttons = screen.getAllByTestId('button');
    const testBtn = buttons.find(b => b.textContent?.includes('Send Test Email'));
    expect(testBtn?.hasAttribute('disabled')).toBe(true);
  });

  it('Save Settings button is disabled when isSaving is true', () => {
    wrap(<TestWrapper isSaving={true} />);
    const buttons = screen.getAllByTestId('button');
    const saveBtn = buttons.find(b => b.getAttribute('type') === 'submit');
    expect(saveBtn?.hasAttribute('disabled')).toBe(true);
  });

  it('does not render test result alert when testResult is null', () => {
    wrap(<TestWrapper testResult={null} />);
    expect(screen.queryByTestId('alert')).toBeNull();
  });

  it('renders success test result alert', () => {
    const testResult = {
      success: true,
      message: 'Test email sent successfully',
      timestamp: new Date().toISOString(),
    };
    wrap(<TestWrapper testResult={testResult} />);
    const alerts = screen.getAllByTestId('alert');
    expect(alerts.length).toBeGreaterThan(0);
    const alertDescriptions = screen.getAllByTestId('alert-description');
    const matchingDesc = alertDescriptions.find(d => d.textContent?.includes('Test email sent successfully'));
    expect(matchingDesc).toBeTruthy();
  });

  it('renders failed test result alert', () => {
    const testResult = {
      success: false,
      message: 'Failed to send email',
      timestamp: new Date().toISOString(),
    };
    wrap(<TestWrapper testResult={testResult} />);
    const alerts = screen.getAllByTestId('alert');
    expect(alerts.length).toBeGreaterThan(0);
    const alertDescriptions = screen.getAllByTestId('alert-description');
    const matchingDesc = alertDescriptions.find(d => d.textContent?.includes('Failed to send email'));
    expect(matchingDesc).toBeTruthy();
  });
});
