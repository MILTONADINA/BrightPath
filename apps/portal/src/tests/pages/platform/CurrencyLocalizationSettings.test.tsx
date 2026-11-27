import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

// The page calls usePlatformSettingsValue FOUR times with different keys, so the
// mock must be key-aware — a key-blind stub would hand the same object to all
// four and make the loading/error branches untestable.
const settings = vi.hoisted(() => ({
  byKey: {} as Record<string, { data?: unknown; isLoading?: boolean; error?: unknown }>,
  save: { mutate: (..._a: any[]) => {}, isPending: false },
}));

vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: (key: string) =>
    settings.byKey[key] ?? { data: undefined, isLoading: false, error: null },
  useSavePlatformSettingsValue: () => settings.save,
  useTenantCountsByLevel: () => ({ data: undefined }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

// The real Switch is used deliberately: a stub that drops `onCheckedChange`
// would make every toggle assertion below unfalsifiable.

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <button data-testid="tabstrigger" {...props}>{children}</button>,
}));

vi.mock('@/pages/platform/LanguagesTabContent', () => ({
  LanguagesTabContent: () => <div data-testid="LanguagesTabContent">LanguagesTabContent</div>
}));

/**
 * Exchange rates come from `currency_rates` — the same table
 * PlatformRevenueFxService converts tenant revenue with — not from a literal in
 * the component. The stub returns what the endpoint returns, including the
 * empty array a fresh platform gets.
 */
const rates = vi.hoisted(() => ({
  latest: [] as Array<{ from: string; to: string; rate: string; effective_date: string }>,
  save: vi.fn(),
  fail: null as unknown,
  // What the backend says PlatformRevenueFxService converts into.
  quote: 'KES',
  quoteFail: null as unknown,
  requestedQuote: '' as string,
}));

vi.mock('@/lib/api/platform/currency-rates', () => ({
  fetchLatestCurrencyRates: vi.fn(async (to: string) => {
    rates.requestedQuote = to;
    if (rates.fail) throw rates.fail;
    return rates.latest;
  }),
  // The quote currency is SERVED by the backend, not restated on the client.
  fetchReportingCurrency: vi.fn(async () => {
    if (rates.quoteFail) throw rates.quoteFail;
    return rates.quote;
  }),
  saveCurrencyRate: (...args: unknown[]) => rates.save(...args),
}));

import CurrencyLocalizationSettings from '@/pages/platform/CurrencyLocalizationSettings';

// A per-render client: a shared one would carry the rates query's cache from
// one test's fixture into the next.
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}
  >
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const rowFor = (code: string) =>
  screen.getByText(code).closest('[data-testid="tablerow"]') as HTMLElement;

beforeEach(() => {
  settings.byKey = {};
  settings.save = { mutate: vi.fn(), isPending: false };
  rates.latest = [];
  rates.fail = null;
  rates.quote = 'KES';
  rates.quoteFail = null;
  rates.requestedQuote = '';
  rates.save = vi.fn().mockResolvedValue({});
});

describe('CurrencyLocalizationSettings', () => {
  it('renders the real page inside the dashboard layout', () => {
    const { getByTestId } = wrap(<CurrencyLocalizationSettings />);
    expect(getByTestId('dashboardlayout')).toBeTruthy();
    expect(screen.getByText('Currency & Localization')).toBeTruthy();
    expect(screen.getByText('Manage supported currencies and languages')).toBeTruthy();
    expect(screen.getByText('Supported Currencies')).toBeTruthy();
    expect(screen.getByTestId('LanguagesTabContent')).toBeTruthy();
  });

  it('renders the ISO currency catalog', () => {
    wrap(<CurrencyLocalizationSettings />);
    for (const code of ['KES', 'UGX', 'TZS', 'NGN', 'GHS', 'ZAR', 'USD', 'EUR', 'GBP']) {
      expect(rowFor(code)).toBeTruthy();
    }
    expect(within(rowFor('KES')).getByText('Kenyan Shilling')).toBeTruthy();
    expect(within(rowFor('NGN')).getByText('₦')).toBeTruthy();
  });

  /**
   * THE DEFECT. `DEFAULT_CURRENCIES` carried `rate_to_usd: 153.50` for KES and
   * eight more hand-typed numbers. The settings reader returns null for an
   * unset key and the load effect only overwrites on a truthy value, so on a
   * fresh platform those literals were displayed as "Rate to USD" — and "Save
   * Changes" persisted them as though an operator had entered them.
   */
  it('REGRESSION: a currency with no stored rate shows nothing, not 153.5', async () => {
    wrap(<CurrencyLocalizationSettings />);
    // The placeholder only becomes "Not set" once the rates query has actually
    // answered — while it is in flight the field says nothing at all, which is
    // also the point: no number is shown before one is known.
    await waitFor(() =>
      expect(
        (within(rowFor('UGX')).getByTestId('input') as HTMLInputElement).placeholder,
      ).toBe('Not set'),
    );
    expect(
      (within(rowFor('UGX')).getByTestId('input') as HTMLInputElement).value,
    ).toBe('');
    expect(screen.queryByDisplayValue('153.5')).toBeNull();
    expect(screen.queryByDisplayValue('3750')).toBeNull();
    expect(screen.queryByDisplayValue('1550')).toBeNull();
  });

  it('shows the rate actually stored in currency_rates, with its date', async () => {
    rates.latest = [
      { from: 'UGX', to: 'KES', rate: '0.034521', effective_date: '2026-08-01' },
    ];
    wrap(<CurrencyLocalizationSettings />);
    await waitFor(() =>
      expect(
        (within(rowFor('UGX')).getByTestId('input') as HTMLInputElement).value,
      ).toBe('0.034521'),
    );
    expect(within(rowFor('UGX')).getByText('2026-08-01')).toBeTruthy();
    // A currency with no row still says so.
    expect(within(rowFor('NGN')).getByText('—')).toBeTruthy();
  });

  it('does not offer a rate field for the quote currency itself', async () => {
    wrap(<CurrencyLocalizationSettings />);
    // KES -> KES is 1 by definition, so that row has no input.
    await waitFor(() =>
      expect(within(rowFor('KES')).queryByTestId('input')).toBeNull(),
    );
    expect(within(rowFor('EUR')).getByTestId('input')).toBeTruthy();
  });

  it('toggles a currency on', () => {
    wrap(<CurrencyLocalizationSettings />);
    const eur = within(rowFor('EUR')).getByRole('switch') as HTMLInputElement;
    expect(eur.checked).toBe(false);
    fireEvent.click(eur);
    expect((within(rowFor('EUR')).getByRole('switch') as HTMLInputElement).checked).toBe(true);
  });

  it('writes an edited rate to currency_rates, and the toggles to settings', async () => {
    wrap(<CurrencyLocalizationSettings />);
    // The rate inputs stay DISABLED until the server states the quote
    // currency, so a change fired before that would be silently ignored.
    await waitFor(() =>
      expect(
        (within(rowFor('GHS')).getByTestId('input') as HTMLInputElement).disabled,
      ).toBe(false),
    );
    fireEvent.change(within(rowFor('GHS')).getByTestId('input'), {
      target: { value: '0.0645' },
    });
    fireEvent.click(screen.getByText('Save Changes'));

    await waitFor(() => expect(rates.save).toHaveBeenCalledTimes(1));
    // A STRING reaches the Decimal(10,6) column — never a float.
    expect(rates.save).toHaveBeenCalledWith({
      from: 'GHS',
      to: 'KES',
      rate: '0.0645',
    });

    await waitFor(() => expect(settings.save.mutate).toHaveBeenCalled());
    const [payload] = (settings.save.mutate as any).mock.calls[0];
    expect(payload.key).toBe('currencies');
    // The persisted setting carries enablement ONLY: the rate has exactly one
    // home now, and it is not platform_settings.
    expect(Object.keys(payload.value[0]).sort()).toEqual(['code', 'is_enabled']);
    expect(JSON.stringify(payload.value)).not.toContain('rate');
  });

  it('REGRESSION: an untouched rate is not restamped with today', async () => {
    rates.latest = [
      { from: 'UGX', to: 'KES', rate: '0.034521', effective_date: '2026-08-01' },
    ];
    wrap(<CurrencyLocalizationSettings />);
    await waitFor(() =>
      expect(
        (within(rowFor('UGX')).getByTestId('input') as HTMLInputElement).value,
      ).toBe('0.034521'),
    );
    fireEvent.click(screen.getByText('Save Changes'));
    await waitFor(() => expect(settings.save.mutate).toHaveBeenCalled());
    expect(rates.save).not.toHaveBeenCalled();
  });

  it('refuses to save a rate that is not a positive decimal', async () => {
    wrap(<CurrencyLocalizationSettings />);
    fireEvent.change(within(rowFor('GHS')).getByTestId('input'), {
      target: { value: 'abc' },
    });
    fireEvent.click(screen.getByText('Save Changes'));
    expect(rates.save).not.toHaveBeenCalled();
    expect(settings.save.mutate).not.toHaveBeenCalled();
  });

  it('adopts persisted enablement and the persisted default', () => {
    settings.byKey = {
      currencies: {
        data: [{ code: 'NGN', is_enabled: true }],
        isLoading: false,
        error: null,
      },
      default_currency: { data: 'NGN', isLoading: false, error: null },
    };
    wrap(<CurrencyLocalizationSettings />);
    expect((within(rowFor('NGN')).getByRole('switch') as HTMLInputElement).checked).toBe(true);
    expect((within(rowFor('KES')).getByRole('switch') as HTMLInputElement).checked).toBe(false);
    expect(within(rowFor('NGN')).getByText('Default')).toBeTruthy();
    expect((within(rowFor('NGN')).getByRole('switch') as HTMLInputElement).disabled).toBe(true);
  });

  it('says so when no currency is enabled instead of an empty picker', () => {
    wrap(<CurrencyLocalizationSettings />);
    expect(screen.getByTestId('no-enabled-currencies')).toBeTruthy();
  });

  it('shows the loading shell while either settings query is in flight', () => {
    settings.byKey = { languages: { data: undefined, isLoading: true, error: null } };
    wrap(<CurrencyLocalizationSettings />);
    expect(screen.getByTestId('dashboardlayout')).toBeTruthy();
    expect(screen.queryByText('Currency & Localization')).toBeNull();
  });

  it.each(['currencies', 'languages', 'default_currency', 'default_language'])('renders the error state when %s fails', (key) => {
    settings.byKey = { [key]: { data: undefined, isLoading: false, error: new Error('boom') } };
    wrap(<CurrencyLocalizationSettings />);
    expect(screen.getByTestId('errorstate')).toBeTruthy();
    expect(screen.queryByText('Currency & Localization')).toBeNull();
  });

  /**
   * THE DEFECT THIS ROUND. The client declared `RATE_QUOTE_CURRENCY = "USD"`
   * while PlatformRevenueFxService looks up `X -> KES`
   * (PLATFORM_REPORTING_CURRENCY), so every rate an operator typed was stored
   * as (X, USD) — a pair nothing queries — and every non-KES tenant stayed
   * EXCLUDED from the platform revenue total with only a server WARN.
   */
  it("REGRESSION: quotes rates into the unit the BACKEND states", async () => {
    wrap(<CurrencyLocalizationSettings />);
    await waitFor(() => expect(rates.requestedQuote).toBe('KES'));
    await waitFor(() =>
      expect(
        (within(rowFor('UGX')).getByTestId('input') as HTMLInputElement).disabled,
      ).toBe(false),
    );
    fireEvent.change(within(rowFor('UGX')).getByTestId('input'), {
      target: { value: '0.034521' },
    });
    fireEvent.click(screen.getByText('Save Changes'));
    await waitFor(() => expect(rates.save).toHaveBeenCalledTimes(1));
    expect(rates.save).toHaveBeenCalledWith({
      from: 'UGX',
      to: 'KES',
      rate: '0.034521',
    });
  });

  it('follows the server when it names a different reporting currency', async () => {
    rates.quote = 'NGN';
    wrap(<CurrencyLocalizationSettings />);
    await waitFor(() => expect(rates.requestedQuote).toBe('NGN'));
    expect(screen.getByText(/Rate to NGN/)).toBeTruthy();
    await waitFor(() =>
      expect(
        (within(rowFor('KES')).getByTestId('input') as HTMLInputElement).disabled,
      ).toBe(false),
    );
    fireEvent.change(within(rowFor('KES')).getByTestId('input'), {
      target: { value: '0.012' },
    });
    fireEvent.click(screen.getByText('Save Changes'));
    await waitFor(() => expect(rates.save).toHaveBeenCalledTimes(1));
    expect(rates.save.mock.calls[0][0].to).toBe('NGN');
  });

  it('REGRESSION: writes NOTHING when the reporting currency is unavailable', async () => {
    rates.quoteFail = new Error('down');
    wrap(<CurrencyLocalizationSettings />);
    // No rates query is issued at all — guessing a pair is the whole defect.
    await waitFor(() => expect(screen.getByTestId('rates-error')).toBeTruthy());
    expect(rates.requestedQuote).toBe('');
    fireEvent.click(screen.getByText('Save Changes'));
    expect(rates.save).not.toHaveBeenCalled();
    expect(settings.save.mutate).not.toHaveBeenCalled();
  });
});
