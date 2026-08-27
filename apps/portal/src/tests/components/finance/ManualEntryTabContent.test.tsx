import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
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

vi.mock('@/components/ui/tabs', () => ({
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabs-content" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ onChange, value, id, ...props }: any) => (
    <input data-testid={`input-${id || 'field'}`} id={id} value={value} onChange={onChange} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => (
    <div data-testid="select">
      <select value={value} onChange={e => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@mui/icons-material/Error', () => ({ default: () => <svg /> }));

import { ManualEntryTabContent } from '@/components/finance/ManualEntryTabContent';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseFormData = {
  name: 'Main Account',
  bank_name: 'KCB',
  account_number: '1234567890',
  account_type: 'checking' as const,
  currency: 'KES',
  balance: '0.00',
};

describe('ManualEntryTabContent', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ManualEntryTabContent formData={baseFormData} setFormData={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('shows informational alert', () => {
    wrap(<ManualEntryTabContent formData={baseFormData} setFormData={vi.fn()} />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('renders account name input with current value', () => {
    wrap(<ManualEntryTabContent formData={baseFormData} setFormData={vi.fn()} />);
    const input = screen.getByTestId('input-account-name') as HTMLInputElement;
    expect(input.value).toBe('Main Account');
  });

  it('renders bank name input with current value', () => {
    wrap(<ManualEntryTabContent formData={baseFormData} setFormData={vi.fn()} />);
    const input = screen.getByTestId('input-bank-name') as HTMLInputElement;
    expect(input.value).toBe('KCB');
  });

  it('renders account number input with current value', () => {
    wrap(<ManualEntryTabContent formData={baseFormData} setFormData={vi.fn()} />);
    const input = screen.getByTestId('input-account-number') as HTMLInputElement;
    expect(input.value).toBe('1234567890');
  });

  it('calls setFormData when account name changes', () => {
    const setFormData = vi.fn();
    wrap(<ManualEntryTabContent formData={baseFormData} setFormData={setFormData} />);
    const input = screen.getByTestId('input-account-name');
    fireEvent.change(input, { target: { value: 'New Name' } });
    expect(setFormData).toHaveBeenCalledWith(expect.objectContaining({ name: 'New Name' }));
  });

  it('calls setFormData when bank name changes', () => {
    const setFormData = vi.fn();
    wrap(<ManualEntryTabContent formData={baseFormData} setFormData={setFormData} />);
    const input = screen.getByTestId('input-bank-name');
    fireEvent.change(input, { target: { value: 'Equity Bank' } });
    expect(setFormData).toHaveBeenCalledWith(expect.objectContaining({ bank_name: 'Equity Bank' }));
  });

  it('renders account type label', () => {
    wrap(<ManualEntryTabContent formData={baseFormData} setFormData={vi.fn()} />);
    expect(screen.getByText('Account Type *')).toBeTruthy();
  });

  it('renders currency label', () => {
    wrap(<ManualEntryTabContent formData={baseFormData} setFormData={vi.fn()} />);
    expect(screen.getByText('Currency *')).toBeTruthy();
  });

  it('offers the shared African currency catalog instead of a KES-only shortlist', () => {
    wrap(<ManualEntryTabContent formData={baseFormData} setFormData={vi.fn()} />);
    expect(screen.getByRole('option', { name: 'NGN (Nigerian Naira)' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'GHS (Ghanaian Cedi)' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'ZAR (South African Rand)' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'SLE (Sierra Leonean Leone)' })).toBeTruthy();
  });

  it('renders opening balance input', () => {
    wrap(<ManualEntryTabContent formData={baseFormData} setFormData={vi.fn()} />);
    expect(screen.getByTestId('input-balance')).toBeTruthy();
  });
});
