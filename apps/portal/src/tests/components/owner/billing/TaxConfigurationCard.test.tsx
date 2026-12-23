import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, sx: _sx, ...props }: any) => (
    <button data-testid="button" {...props}>{children}</button>
  )
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => <div data-testid="switch" {...props}>{children}</div>
}));

const fetchTaxConfig = vi.fn();
const saveTaxConfig = vi.fn();
vi.mock('@/lib/api/owner', () => ({
  fetchTaxConfig: (...args: any[]) => fetchTaxConfig(...args),
  saveTaxConfig: (...args: any[]) => saveTaxConfig(...args),
}));

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { success: (...a: any[]) => toastSuccess(...a), error: (...a: any[]) => toastError(...a) } }));

import { TaxConfigurationCard } from '@/components/owner/billing/TaxConfigurationCard';

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={newClient()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const SAMPLE = {
  enabled: true,
  type: 'vat' as const,
  rate: 16,
  includedInPrice: false,
  taxNumber: '',
  displayOnInvoice: true,
};

describe('TaxConfigurationCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchTaxConfig.mockResolvedValue(SAMPLE);
    saveTaxConfig.mockResolvedValue(SAMPLE);
  });

  it('shows the fetched tax rate once the stored configuration has loaded', async () => {
    fetchTaxConfig.mockResolvedValue({ ...SAMPLE, rate: 7.5 });
    const { findByText, getByText } = wrap(<TaxConfigurationCard />);
    expect(getByText('Tax Configuration')).toBeTruthy();
    expect(await findByText('Current rate: 7.5%')).toBeTruthy();
    expect(fetchTaxConfig).toHaveBeenCalledTimes(1);
  });

  it('keeps Save disabled and states the read failure when the tax configuration cannot be loaded', async () => {
    fetchTaxConfig.mockRejectedValue(new Error('owner api down'));
    const { findByTestId, getAllByTestId } = wrap(<TaxConfigurationCard />);
    expect((await findByTestId('tax-config-unread')).textContent).toMatch(/could not be loaded/);
    expect(getAllByTestId('button')[0]).toBeDisabled();
    expect(saveTaxConfig).not.toHaveBeenCalled();
  });

  it('loads existing config on mount via the API', async () => {
    wrap(<TaxConfigurationCard />);
    await vi.waitFor(() => expect(fetchTaxConfig).toHaveBeenCalled());
  });

  it('persists via saveTaxConfig and toasts success on save', async () => {
    const { getAllByTestId, queryByTestId } = wrap(<TaxConfigurationCard />);
    const saveButton = getAllByTestId('button')[0];
    await vi.waitFor(() => expect(queryByTestId('tax-config-unread')).not.toBeInTheDocument());
    expect(saveButton).not.toBeDisabled();
    saveButton.click();
    await vi.waitFor(() => expect(saveTaxConfig).toHaveBeenCalled());
    await vi.waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Tax configuration saved successfully'));
  });

  it('toasts error when save fails', async () => {
    saveTaxConfig.mockRejectedValueOnce(new Error('boom'));
    const { getAllByTestId, queryByTestId } = wrap(<TaxConfigurationCard />);
    const saveButton = getAllByTestId('button')[0];
    await vi.waitFor(() => expect(queryByTestId('tax-config-unread')).not.toBeInTheDocument());
    expect(saveButton).not.toBeDisabled();
    saveButton.click();
    await vi.waitFor(() => expect(toastError).toHaveBeenCalledWith('Failed to save tax configuration'));
  });
});
