import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const tenantApi = vi.hoisted(() => ({
  getTenantIdFromAuth: vi.fn(),
  fetchTenantConfigTable: vi.fn(),
}));

vi.mock('@/lib/api/tenant', () => tenantApi);

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useTenantConfig } from '@/hooks/useTenantConfig';

/**
 * The real wire shape of `GET /organization/config/detailed`: the tenant's
 * localization columns FLAT, with `currency` an ISO-4217 code STRING
 * (`tenants.currency` is `String @db.VarChar(3)`) — never a nested object.
 */
const detailedConfig = (currency: unknown, extra: Record<string, unknown> = {}) => ({
  id: 't1',
  tenant_id: 't1',
  timezone: 'Africa/Lagos',
  language: 'en',
  date_format: 'DD/MM/YYYY',
  currency,
  ...extra,
});

// A fresh QueryClient per test: the hook's query key is the constant
// ["tenant-config"], so a shared cache would leak one tenant into the next.
const makeWrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
};

const renderForTenantCurrency = async (currency: unknown, extra?: Record<string, unknown>) => {
  tenantApi.fetchTenantConfigTable.mockResolvedValue(detailedConfig(currency, extra));
  const { result } = renderHook(() => useTenantConfig(), { wrapper: makeWrapper() });
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  return result;
};

beforeEach(() => {
  tenantApi.getTenantIdFromAuth.mockReset();
  tenantApi.fetchTenantConfigTable.mockReset().mockResolvedValue(detailedConfig('KES'));
});

const wrapper = makeWrapper();

describe('useTenantConfig', () => {
  it('returns config, currency, phone, locale, grading and isLoading', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    expect(result.current).toHaveProperty('config');
    expect(result.current).toHaveProperty('currency');
    expect(result.current).toHaveProperty('phone');
    expect(result.current).toHaveProperty('locale');
    expect(result.current).toHaveProperty('grading');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('returns helper functions', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    expect(typeof result.current.formatCurrency).toBe('function');
    expect(typeof result.current.formatPhone).toBe('function');
    expect(typeof result.current.validatePhone).toBe('function');
    expect(typeof result.current.getGradeLabel).toBe('function');
    expect(typeof result.current.isPassingGrade).toBe('function');
  });

  it('formatCurrency returns a string', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    const formatted = result.current.formatCurrency(1000);
    expect(typeof formatted).toBe('string');
    expect(formatted).toContain('1,000');
  });

  it('formatCurrency without symbol returns only the number', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    const formatted = result.current.formatCurrency(1000, false);
    expect(typeof formatted).toBe('string');
  });

  it('validatePhone returns a boolean', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    const valid = result.current.validatePhone('+254712345678');
    expect(typeof valid).toBe('boolean');
  });

  it('isPassingGrade returns true for score at or above passing threshold after the config read', async () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    await waitFor(() => expect(result.current.availability).toBe('ready'));
    expect(result.current.isPassingGrade(50)).toBe(true);
    expect(result.current.isPassingGrade(80)).toBe(true);
  });

  it('isPassingGrade returns false for score below passing threshold', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    expect(result.current.isPassingGrade(49)).toBe(false);
  });

  it('getGradeLabel returns a string', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    const label = result.current.getGradeLabel(75);
    expect(typeof label).toBe('string');
  });

  it('currency defaults to KES config only after a successful read', async () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    await waitFor(() => expect(result.current.availability).toBe('ready'));
    expect(result.current.currency.code).toBe('KES');
  });
});

describe('useTenantConfig currency boundary (flat ISO code string)', () => {
  it('maps the canonical flat locale columns into the locale section', async () => {
    const result = await renderForTenantCurrency('NGN', {
      timezone: 'Africa/Lagos',
      language: 'yo',
      date_format: 'YYYY-MM-DD',
    });

    // R121-3 — INV-TIME-001: these values are flat on the real wire payload.
    expect(result.current.locale.timezone).toBe('Africa/Lagos');
    expect(result.current.locale.language).toBe('yo');
    expect(result.current.locale.date_format).toBe('YYYY-MM-DD');
  });

  it('keeps nested locale presentation keys while flat canonical columns win', async () => {
    const result = await renderForTenantCurrency('NGN', {
      timezone: 'Africa/Lagos',
      locale: {
        code: 'en-NG',
        timezone: 'Africa/Accra',
        first_day_of_week: 0,
      },
    });

    expect(result.current.locale.code).toBe('en-NG');
    expect(result.current.locale.first_day_of_week).toBe(0);
    expect(result.current.locale.timezone).toBe('Africa/Lagos');
  });

  it('falls back to the default zone when the flat timezone is absent', async () => {
    tenantApi.fetchTenantConfigTable.mockResolvedValue({
      currency: 'KES',
      locale: { code: 'fr-SN' },
    });
    const { result } = renderHook(() => useTenantConfig(), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.locale.code).toBe('fr-SN');
    expect(result.current.locale.timezone).toBe('Africa/Nairobi');
  });

  it('labels a Nigerian tenant in naira, not Kenyan shillings', async () => {
    const result = await renderForTenantCurrency('NGN');

    expect(result.current.currency.code).toBe('NGN');
    expect(result.current.currency.symbol).toBe('₦');
    const rendered = result.current.formatCurrency(1000);
    expect(rendered.startsWith('₦')).toBe(true);
    expect(rendered).not.toContain('KSh');
    expect(rendered).not.toContain('KES');
  });

  it('does not shred the code string into index keys', async () => {
    const result = await renderForTenantCurrency('NGN');

    // The defect shape: `{ ...KES, ...'NGN' }` === { symbol: 'KSh', 0:'N', 1:'G', 2:'N' }
    expect(result.current.currency).not.toHaveProperty('0');
    expect(result.current.currency).not.toHaveProperty('1');
    expect(result.current.currency).not.toHaveProperty('2');
  });

  it.each([
    ['UGX', 'USh'],
    ['ZAR', 'R'],
    ['GHS', 'GH₵'],
    ['USD', '$'],
    ['TZS', 'TSh'],
  ])('resolves %s to the %s symbol used across pages/finance', async (code, symbol) => {
    const result = await renderForTenantCurrency(code);

    expect(result.current.currency.code).toBe(code);
    expect(result.current.currency.symbol).toBe(symbol);
    expect(result.current.formatCurrency(250).startsWith(symbol)).toBe(true);
  });

  it('normalizes a lowercase / padded code', async () => {
    const result = await renderForTenantCurrency('  ngn ');

    expect(result.current.currency.code).toBe('NGN');
    expect(result.current.currency.symbol).toBe('₦');
  });

  it('falls back to the code itself for a currency the portal has no symbol for', async () => {
    const result = await renderForTenantCurrency('MWK');

    expect(result.current.currency.code).toBe('MWK');
    expect(result.current.currency.symbol).toBe('MWK');
    expect(result.current.formatCurrency(10)).not.toContain('KSh');
  });

  it('keeps the full Kenyan defaults when the tenant really is KES', async () => {
    const result = await renderForTenantCurrency('KES');

    expect(result.current.currency).toEqual({
      code: 'KES',
      symbol: 'KSh',
      name: 'Kenyan Shilling',
      decimals: 2,
      position: 'before',
    });
  });

  it.each([[null], [undefined], [12], ['NOT-A-CODE'], [['NGN']]])(
    'falls back to the default currency for the unusable value %s',
    async (currency) => {
      const result = await renderForTenantCurrency(currency);

      expect(result.current.currency.code).toBe('KES');
      expect(result.current.currency.symbol).toBe('KSh');
      expect(result.current.currency).not.toHaveProperty('0');
    },
  );

  it('honours an explicit currency object, deriving the symbol from its code', async () => {
    const result = await renderForTenantCurrency({ code: 'ZAR' });

    expect(result.current.currency.code).toBe('ZAR');
    expect(result.current.currency.symbol).toBe('R');
  });

  it('lets an explicit currency object override the derived symbol and position', async () => {
    const result = await renderForTenantCurrency({
      code: 'ZAR',
      symbol: 'ZAR',
      position: 'after',
      decimals: 0,
    });

    expect(result.current.formatCurrency(1500)).toBe('1,500 ZAR');
  });

  it('does not shred scalar phone/locale/grading values either', async () => {
    const result = await renderForTenantCurrency('NGN', {
      phone: 'not-an-object',
      locale: 'en-NG',
      grading: 'percentage',
    });

    expect(result.current.phone.dial_code).toBe('+254');
    expect(result.current.phone).not.toHaveProperty('0');
    expect(result.current.locale.code).toBe('en-KE');
    expect(result.current.locale).not.toHaveProperty('0');
    expect(result.current.grading.passing_grade).toBe(50);
    expect(result.current.grading).not.toHaveProperty('0');
  });

  it('surfaces a failed self-scoped config read without impersonating Kenya', async () => {
    tenantApi.fetchTenantConfigTable.mockRejectedValue(new Error('config offline'));
    const { result } = renderHook(() => useTenantConfig(), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.availability).toBe('error');
    expect(result.current.error).toEqual(expect.objectContaining({ message: 'config offline' }));
    expect(result.current.config).toBeNull();
    expect(result.current.currency.code).toBe('XXX');
    expect(result.current.locale.timezone).toBe('UTC');
    expect(tenantApi.fetchTenantConfigTable).toHaveBeenCalledWith();
  });
});
