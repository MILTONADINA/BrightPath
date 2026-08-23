/**
 * INV-MONEY-005 — an absent or unreadable tax configuration MUST resolve to NO
 * tax; it MUST NOT fall back to a jurisdiction-specific default.
 *
 * The card seeded `{ enabled: true, type: 'vat', rate: 16 }`, displayed that as
 * the organisation's current setting ("Current rate: 16%"), and left Save
 * enabled. On a failed GET /organization/tax-config — 503, or an instant 403/404
 * since the app QueryClient sets retry:false for 4xx — a Ghanaian owner would
 * be shown Kenyan VAT and could POST it as their own choice, after which every
 * generate-invoice run stamped "VAT (16%)" on their bills. The jurisdiction
 * fallback was CREATING the payer's configuration on the write path.
 *
 * The backend was already corrected for this clause
 * (organization-tax-config.helper.ts: `enabled: false, rate: 0` — "absence is
 * not consent to a statutory charge"); this pins the portal to the same rule.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const fetchTaxConfig = vi.fn();
const saveTaxConfig = vi.fn();
vi.mock('@/lib/api/owner', () => ({
  fetchTaxConfig: (...a: unknown[]) => fetchTaxConfig(...a),
  saveTaxConfig: (...a: unknown[]) => saveTaxConfig(...a),
}));

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));
// `respectDisabled: false` models the click getting through anyway (a styled
// wrapper that forwards `disabled` as a plain prop, a stray Enter key): the
// handler itself must still refuse to write.
const buttonState = { respectDisabled: true };
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, disabled, onClick }: any) =>
    buttonState.respectDisabled
      ? <button data-testid="save-tax" disabled={disabled} onClick={onClick}>{children}</button>
      : <div data-testid="save-tax" data-disabled={String(!!disabled)} onClick={onClick}>{children}</div>,
}));
vi.mock('@/components/ui/input', () => ({ Input: (p: any) => <input {...p} onChange={() => {}} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children }: any) => <label>{children}</label> }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children }: any) => <div>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <div />,
}));
vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked }: any) => <input type="checkbox" readOnly checked={!!checked} data-testid="switch" />,
}));

import { TaxConfigurationCard } from '@/components/owner/billing/TaxConfigurationCard';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

describe('TaxConfigurationCard fails closed on an unreadable tax config', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    buttonState.respectDisabled = true;
    saveTaxConfig.mockResolvedValue({});
  });

  it('shows no tax at all when the read fails — never Kenyan 16% VAT', async () => {
    fetchTaxConfig.mockRejectedValue(new Error('503'));

    const { getByTestId, queryByText } = wrap(<TaxConfigurationCard />);

    await waitFor(() => expect(getByTestId('tax-config-unread')).toBeTruthy());
    // The "Enable Tax" switch is off, so no rate row is rendered at all, and
    // nothing on the card claims a 16% VAT the owner never configured.
    expect(queryByText(/Current rate: 16%/)).toBeNull();
    expect(queryByText(/Current rate/)).toBeNull();
    expect((getByTestId('switch') as HTMLInputElement).checked).toBe(false);
  });

  it('refuses to POST a jurisdiction default as the owner’s choice', async () => {
    fetchTaxConfig.mockRejectedValue(new Error('503'));

    const { getByTestId } = wrap(<TaxConfigurationCard />);
    await waitFor(() => expect(getByTestId('tax-config-unread')).toBeTruthy());

    const save = getByTestId('save-tax') as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    fireEvent.click(save);
    expect(saveTaxConfig).not.toHaveBeenCalled();
  });

  it('refuses in the handler too, even when the click gets through', async () => {
    buttonState.respectDisabled = false;
    fetchTaxConfig.mockRejectedValue(new Error('503'));

    const { getByTestId } = wrap(<TaxConfigurationCard />);
    await waitFor(() => expect(getByTestId('tax-config-unread')).toBeTruthy());

    fireEvent.click(getByTestId('save-tax'));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(saveTaxConfig).not.toHaveBeenCalled();
  });

  it('still saves the real stored configuration once the read succeeds', async () => {
    const stored = { enabled: true, type: 'vat' as const, rate: 7.5, includedInPrice: false, taxNumber: 'NG-123', displayOnInvoice: true };
    fetchTaxConfig.mockResolvedValue(stored);
    saveTaxConfig.mockResolvedValue(stored);

    const { getByTestId, queryByTestId } = wrap(<TaxConfigurationCard />);
    await waitFor(() => expect(fetchTaxConfig).toHaveBeenCalled());
    await waitFor(() => expect(queryByTestId('tax-config-unread')).toBeNull());

    const save = getByTestId('save-tax') as HTMLButtonElement;
    expect(save.disabled).toBe(false);
    fireEvent.click(save);

    await waitFor(() => expect(saveTaxConfig).toHaveBeenCalledWith(stored));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
  });
});
