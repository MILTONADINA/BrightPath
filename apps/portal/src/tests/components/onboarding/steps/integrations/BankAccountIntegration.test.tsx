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
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

// Mutable holder so a test can supply an ALREADY-CONFIGURED account and assert
// which identity the save carries (F0228).
const bankHooks = vi.hoisted(() => ({
  existing: null as Record<string, unknown> | null,
  mutateAsync: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('@/hooks/useIntegrations', () => ({
  useBankAccountSettings: () => ({
    data: bankHooks.existing,
    isLoading: false,
    isSuccess: true,
    error: null,
    refetch: bankHooks.refetch,
  }),
  useSaveBankAccountSettings: () => ({
    mutateAsync: bankHooks.mutateAsync,
    isPending: false,
  }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children, ...rest }: any) => (
    <div data-testid="card-content" {...rest}>
      {children}
    </div>
  ),
  CardDescription: ({ children }: any) => <div data-testid="card-description">{children}</div>,
  CardHeader: ({ children }: any) => <div data-testid="card-header">{children}</div>,
  CardTitle: ({ children, ...rest }: any) => (
    <div data-testid="card-title" {...rest}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...rest }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...rest}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => (
    <label data-testid="label" htmlFor={htmlFor}>
      {children}
    </label>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

import { BankAccountIntegration } from '@/components/onboarding/steps/integrations/BankAccountIntegration';

const createQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement, qc = createQC()) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('BankAccountIntegration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    bankHooks.existing = null;
    bankHooks.mutateAsync.mockResolvedValue({});
  });
  afterEach(() => cleanup());

  it('renders the card component', () => {
    wrap(<BankAccountIntegration />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders Bank Transfer Settings title', () => {
    wrap(<BankAccountIntegration />);
    expect(screen.getByTestId('card-title')).toBeTruthy();
  });

  it('renders card description', () => {
    wrap(<BankAccountIntegration />);
    expect(screen.getByTestId('card-description')).toBeTruthy();
  });

  it('renders Bank Name label', () => {
    wrap(<BankAccountIntegration />);
    const labels = screen.getAllByTestId('label');
    const bankNameLabel = labels.find((l) => l.getAttribute('for') === 'bank-name');
    expect(bankNameLabel).toBeTruthy();
  });

  it('renders Account Name label', () => {
    wrap(<BankAccountIntegration />);
    const labels = screen.getAllByTestId('label');
    const accountNameLabel = labels.find((l) => l.getAttribute('for') === 'account-name');
    expect(accountNameLabel).toBeTruthy();
  });

  it('renders Account Number label', () => {
    wrap(<BankAccountIntegration />);
    const labels = screen.getAllByTestId('label');
    const accountNumberLabel = labels.find((l) => l.getAttribute('for') === 'account-number');
    expect(accountNumberLabel).toBeTruthy();
  });

  it('renders SWIFT Code label', () => {
    wrap(<BankAccountIntegration />);
    const labels = screen.getAllByTestId('label');
    const swiftLabel = labels.find((l) => l.getAttribute('for') === 'swift-code');
    expect(swiftLabel).toBeTruthy();
  });

  it('renders save button', () => {
    wrap(<BankAccountIntegration />);
    const buttons = screen.getAllByTestId('button');
    expect(buttons.length).toBeGreaterThanOrEqual(1);
  });

  it('renders payment instructions textarea', () => {
    wrap(<BankAccountIntegration />);
    expect(screen.getByTestId('textarea')).toBeTruthy();
  });

  it('renders alert with bank transfer info', () => {
    wrap(<BankAccountIntegration />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('calls onComplete only after a valid save succeeds, never on a refused save', async () => {
    const onComplete = vi.fn();
    const { container } = wrap(<BankAccountIntegration onComplete={onComplete} />);

    fireEvent.click(screen.getByText('Save Bank Details'));
    await Promise.resolve();
    expect(bankHooks.mutateAsync).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.change(container.querySelector('#bank-name')!, { target: { value: 'Equity Bank' } });
    fireEvent.change(container.querySelector('#account-name')!, { target: { value: 'New School' } });
    fireEvent.change(container.querySelector('#account-number')!, { target: { value: '555000111' } });
    fireEvent.change(container.querySelector('#account-currency')!, { target: { value: 'KES' } });
    fireEvent.click(screen.getByText('Save Bank Details'));

    await vi.waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(bankHooks.mutateAsync).toHaveBeenCalledTimes(1);
  });

  // REGRESSION (F0228). The button says "Update Bank Details"; pre-fix the save
  // carried no account id, so the API layer had nothing to PATCH and inserted a
  // SECOND primary row while the stale account stayed payer-facing.
  it('carries the existing account id when updating configured bank details', async () => {
    bankHooks.existing = {
      id: 'acc-on-file-77',
      bank_name: 'KCB',
      account_name: 'BrightPath School',
      account_number: '123456789',
      swift_code: 'KCBLKENX',
      branch_name: 'Westlands',
      payment_instructions: 'Pay by the 5th',
      currency: 'USD',
    };

    wrap(<BankAccountIntegration />);
    expect(screen.getByText('Update Bank Details')).toBeTruthy();

    fireEvent.click(screen.getByText('Update Bank Details'));
    await vi.waitFor(() => expect(bankHooks.mutateAsync).toHaveBeenCalledTimes(1));

    const payload = bankHooks.mutateAsync.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.id).toBe('acc-on-file-77');
    expect(payload.account_number).toBe('123456789');
    expect(payload.currency).toBe('USD');
  });

  // PRESERVATION: a first-time configuration still saves, with NO id, so the
  // API layer creates rather than PATCHing a nonexistent account.
  it('saves a first-time configuration with no account id', async () => {
    const { container } = wrap(<BankAccountIntegration />);
    expect(screen.getByText('Save Bank Details')).toBeTruthy();

    fireEvent.change(container.querySelector('#bank-name')!, { target: { value: 'Equity Bank' } });
    fireEvent.change(container.querySelector('#account-name')!, {
      target: { value: 'New School' },
    });
    fireEvent.change(container.querySelector('#account-number')!, {
      target: { value: '555000111' },
    });
    fireEvent.change(container.querySelector('#account-currency')!, { target: { value: 'ngn' } });
    fireEvent.click(screen.getByText('Save Bank Details'));

    await vi.waitFor(() => expect(bankHooks.mutateAsync).toHaveBeenCalledTimes(1));
    const payload = bankHooks.mutateAsync.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.id).toBeUndefined();
    expect(payload.bank_name).toBe('Equity Bank');
    expect(payload.account_number).toBe('555000111');
    expect(payload.currency).toBe('NGN');
  });

  it('requires an explicit denomination for a new bank account', async () => {
    const { container } = wrap(<BankAccountIntegration />);
    fireEvent.change(container.querySelector('#bank-name')!, { target: { value: 'Bank' } });
    fireEvent.change(container.querySelector('#account-name')!, { target: { value: 'School' } });
    fireEvent.change(container.querySelector('#account-number')!, { target: { value: '123' } });
    fireEvent.click(screen.getByText('Save Bank Details'));
    await Promise.resolve();
    expect(bankHooks.mutateAsync).not.toHaveBeenCalled();
  });
});
