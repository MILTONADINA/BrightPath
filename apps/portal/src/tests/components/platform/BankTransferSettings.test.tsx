import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/usePlatform', () => ({
  usePlatform: vi.fn(),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, placeholder, ...props }: any) => (
    <input id={id} data-testid={`input-${id}`} value={value ?? ''} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ id, checked, onCheckedChange, ...props }: any) => (
    <input type="checkbox" id={id} checked={checked} onChange={(e) => onCheckedChange?.(e.target.checked)} data-testid={`switch-${id}`} {...props} />
  ),
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: (props: any) => <hr data-testid="separator" {...props} />,
}));

import { BankTransferSettings } from '@/components/platform/BankTransferSettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultFormData = {
  bank_name: 'KCB Bank',
  bank_account_name: 'BrightPath Ltd',
  bank_account_number: '1234567890',
  bank_swift_code: 'KCBLKENXXXX',
  bank_branch_name: 'Westlands',
  bank_enabled: false,
};

const defaultProps = {
  formData: defaultFormData as any,
  setFormData: vi.fn(),
  onSave: vi.fn(),
  isSaving: false,
};

describe('BankTransferSettings', () => {
  it('renders the card', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Bank Account Details title', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByText('Bank Account Details')).toBeTruthy();
  });

  it('shows description', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByText(/subscription payments will be deposited/)).toBeTruthy();
  });

  it('renders bank name input', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByTestId('input-bank-name')).toBeTruthy();
  });

  it('renders account name input', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByTestId('input-bank-account-name')).toBeTruthy();
  });

  it('renders account number input', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByTestId('input-bank-account-number')).toBeTruthy();
  });

  it('renders swift code input', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByTestId('input-bank-swift')).toBeTruthy();
  });

  it('renders branch name input', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByTestId('input-bank-branch')).toBeTruthy();
  });

  it('shows bank name value', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByDisplayValue('KCB Bank')).toBeTruthy();
  });

  it('shows account name value', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByDisplayValue('BrightPath Ltd')).toBeTruthy();
  });

  it('renders separator', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByTestId('separator')).toBeTruthy();
  });

  it('renders Enable Bank Transfer switch', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByTestId('switch-bank-enabled')).toBeTruthy();
  });

  it('renders Enable Bank Transfer label', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByText('Enable Bank Transfer')).toBeTruthy();
  });

  it('renders Save Bank Details button', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    expect(screen.getByText('Save Bank Details')).toBeTruthy();
  });

  it('shows Saving... when isSaving is true', () => {
    wrap(<BankTransferSettings {...defaultProps} isSaving={true} />);
    expect(screen.getByText('Saving...')).toBeTruthy();
  });

  it('disables save button when isSaving', () => {
    wrap(<BankTransferSettings {...defaultProps} isSaving={true} />);
    const btn = screen.getByRole('button');
    expect(btn).toHaveProperty('disabled', true);
  });

  it('calls onSave when button clicked', () => {
    const onSave = vi.fn();
    wrap(<BankTransferSettings {...defaultProps} onSave={onSave} />);
    screen.getByText('Save Bank Details').click();
    expect(onSave).toHaveBeenCalled();
  });

  it('calls setFormData when bank name changes', () => {
    const setFormData = vi.fn();
    wrap(<BankTransferSettings {...defaultProps} setFormData={setFormData} />);
    fireEvent.change(screen.getByTestId('input-bank-name'), { target: { value: 'Equity Bank' } });
    expect(setFormData).toHaveBeenCalled();
  });

  it('renders switch unchecked when bank_enabled is false', () => {
    wrap(<BankTransferSettings {...defaultProps} />);
    const sw = screen.getByTestId('switch-bank-enabled') as HTMLInputElement;
    expect(sw.checked).toBe(false);
  });

  it('renders switch checked when bank_enabled is true', () => {
    wrap(<BankTransferSettings {...defaultProps} formData={{ ...defaultFormData, bank_enabled: true } as any} />);
    const sw = screen.getByTestId('switch-bank-enabled') as HTMLInputElement;
    expect(sw.checked).toBe(true);
  });
});
