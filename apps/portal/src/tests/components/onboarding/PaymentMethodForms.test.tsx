import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/payments/StripeProvider', () => ({
  StripeProvider: ({ children }: { children: React.ReactNode }) => <div data-testid="stripe-provider">{children}</div>,
}));

vi.mock('@/components/payments/StripeCardForm', () => ({
  StripeCardForm: ({ amount, currency }: { amount: number; currency: string }) => (
    <div data-testid="stripe-card-form" data-currency={currency}>Amount: {amount}</div>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant }: { children: React.ReactNode; variant?: string }) => <div data-testid="alert" data-variant={variant}>{children}</div>,
  AlertDescription: ({ children }: { children: React.ReactNode }) => <div data-testid="alert-description">{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => <label htmlFor={htmlFor}>{children}</label>,
}));

import {
  CardPaymentForm,
  MpesaPaymentForm,
  BankTransferForm,
} from '@/components/onboarding/PaymentMethodForms';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('CardPaymentForm', () => {
  const baseProps = {
    stripeClientSecret: null,
    stripePublishableKey: null,
    stripeInitializing: false,
    stripeError: null,
    amount: 5000,
    currency: 'KES',
    onSuccess: vi.fn(),
    onError: vi.fn(),
  };

  beforeEach(() => { vi.clearAllMocks(); });

  it('renders without crashing', () => {
    const { container } = wrap(<CardPaymentForm {...baseProps} />);
    expect(container).toBeTruthy();
  });

  it('shows error alert when not initializing and no secret', () => {
    wrap(<CardPaymentForm {...baseProps} />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('shows custom stripe error message', () => {
    wrap(<CardPaymentForm {...baseProps} stripeError="Custom stripe error" />);
    expect(screen.getByText('Custom stripe error')).toBeTruthy();
  });

  it('shows default error message when no stripeError', () => {
    wrap(<CardPaymentForm {...baseProps} />);
    expect(screen.getByText(/Card payment is not available/)).toBeTruthy();
  });

  it('shows initializing spinner when stripeInitializing is true', () => {
    wrap(<CardPaymentForm {...baseProps} stripeInitializing={true} />);
    expect(screen.getByText(/Initializing payment/)).toBeTruthy();
  });

  /**
   * The card form used to print a "KES" literal because nothing handed it a
   * unit. Subscription billing IS KES-denominated (initializeStripe raises the
   * intent with `currency: "kes"`), but that has to be stated, not assumed by
   * the leaf component — the tenant fee path reaching the same component is in
   * the invoice's currency.
   */
  it('REGRESSION: hands the card form the unit the intent was raised in', () => {
    wrap(
      <CardPaymentForm
        {...baseProps}
        currency="UGX"
        stripeClientSecret="cs_x"
        stripePublishableKey="pk_x"
      />,
    );
    expect(
      screen.getByTestId('stripe-card-form').getAttribute('data-currency'),
    ).toBe('UGX');
  });

  it('renders StripeProvider when clientSecret and publishableKey are set', () => {
    wrap(
      <CardPaymentForm
        {...baseProps}
        stripeClientSecret="secret_123"
        stripePublishableKey="pk_test_123"
      />
    );
    expect(screen.getByTestId('stripe-provider')).toBeTruthy();
    expect(screen.getByTestId('stripe-card-form')).toBeTruthy();
  });
});

describe('MpesaPaymentForm', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <MpesaPaymentForm phoneNumber="" onPhoneChange={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('shows M-Pesa label', () => {
    wrap(<MpesaPaymentForm phoneNumber="" onPhoneChange={vi.fn()} />);
    expect(screen.getByText('M-Pesa phone number')).toBeTruthy();
  });

  it('renders phone input with correct placeholder', () => {
    wrap(<MpesaPaymentForm phoneNumber="254712345678" onPhoneChange={vi.fn()} />);
    const input = screen.getByTestId('input');
    expect(input).toBeTruthy();
  });

  it('calls onPhoneChange when input changes', () => {
    const onPhoneChange = vi.fn();
    wrap(<MpesaPaymentForm phoneNumber="" onPhoneChange={onPhoneChange} />);
    fireEvent.change(screen.getByTestId('input'), { target: { value: '254712345678' } });
    expect(onPhoneChange).toHaveBeenCalledWith('254712345678');
  });

  it('displays current phone number value', () => {
    wrap(<MpesaPaymentForm phoneNumber="254712345678" onPhoneChange={vi.fn()} />);
    const inputs = screen.getAllByTestId('input');
    const phoneInput = inputs.find(i => (i as HTMLInputElement).value === '254712345678');
    expect(phoneInput).toBeTruthy();
  });
});

describe('BankTransferForm', () => {
  const bankDetails = { accountName: 'Test School', accountNumber: '12345', bank: 'KCB' };

  it('renders without crashing', () => {
    const { container } = wrap(
      <BankTransferForm bankDetails={bankDetails} onBankDetailsChange={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('shows bank details labels', () => {
    wrap(<BankTransferForm bankDetails={bankDetails} onBankDetailsChange={vi.fn()} />);
    expect(screen.getByText('Bank Name')).toBeTruthy();
    expect(screen.getByText('Account Name')).toBeTruthy();
    expect(screen.getByText('Account Number')).toBeTruthy();
  });

  it('shows note about manual verification', () => {
    wrap(<BankTransferForm bankDetails={bankDetails} onBankDetailsChange={vi.fn()} />);
    expect(screen.getByText(/bank details to complete the transfer/)).toBeTruthy();
  });

  it('calls onBankDetailsChange when bank name changes', () => {
    const onChange = vi.fn();
    wrap(<BankTransferForm bankDetails={bankDetails} onBankDetailsChange={onChange} />);
    const inputs = screen.getAllByTestId('input');
    fireEvent.change(inputs[0], { target: { value: 'Equity Bank' } });
    expect(onChange).toHaveBeenCalled();
  });

  it('renders three inputs for bank fields', () => {
    wrap(<BankTransferForm bankDetails={bankDetails} onBankDetailsChange={vi.fn()} />);
    const inputs = screen.getAllByTestId('input');
    expect(inputs.length).toBeGreaterThanOrEqual(3);
  });
});
