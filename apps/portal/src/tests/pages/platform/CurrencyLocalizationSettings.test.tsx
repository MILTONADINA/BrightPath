import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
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
  LanguagesTabContent: (props: any) => <div data-testid="LanguagesTabContent">LanguagesTabContent</div>
}));

import CurrencyLocalizationSettings from '@/pages/platform/CurrencyLocalizationSettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const rowFor = (code: string) =>
  screen.getByText(code).closest('[data-testid="tablerow"]') as HTMLElement;

beforeEach(() => {
  settings.byKey = {};
  settings.save = { mutate: vi.fn(), isPending: false };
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

  it('renders the built-in African currency table', () => {
    wrap(<CurrencyLocalizationSettings />);
    for (const code of ['KES', 'UGX', 'TZS', 'NGN', 'GHS', 'ZAR', 'USD', 'EUR', 'GBP']) {
      expect(rowFor(code)).toBeTruthy();
    }
    expect(within(rowFor('KES')).getByText('Kenyan Shilling')).toBeTruthy();
    expect(within(rowFor('NGN')).getByText('₦')).toBeTruthy();
    expect((within(rowFor('KES')).getByTestId('input') as HTMLInputElement).value).toBe('153.5');
  });

  it('marks the default currency and locks its enable switch', () => {
    wrap(<CurrencyLocalizationSettings />);
    expect(within(rowFor('KES')).getByText('Default')).toBeTruthy();
    expect(within(rowFor('UGX')).queryByText('Default')).toBeNull();
    expect((within(rowFor('KES')).getByRole('switch') as HTMLInputElement).disabled).toBe(true);
    expect((within(rowFor('UGX')).getByRole('switch') as HTMLInputElement).disabled).toBe(false);
  });

  it('locks the USD rate field — USD is the peg', () => {
    wrap(<CurrencyLocalizationSettings />);
    expect((within(rowFor('USD')).getByTestId('input') as HTMLInputElement).disabled).toBe(true);
    expect((within(rowFor('EUR')).getByTestId('input') as HTMLInputElement).disabled).toBe(false);
  });

  it('toggles a currency on', () => {
    wrap(<CurrencyLocalizationSettings />);
    const eur = within(rowFor('EUR')).getByRole('switch') as HTMLInputElement;
    expect(eur.checked).toBe(false);
    fireEvent.click(eur);
    expect((within(rowFor('EUR')).getByRole('switch') as HTMLInputElement).checked).toBe(true);
  });

  it('edits an exchange rate in place', () => {
    wrap(<CurrencyLocalizationSettings />);
    const input = within(rowFor('GHS')).getByTestId('input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '16.25' } });
    expect((within(rowFor('GHS')).getByTestId('input') as HTMLInputElement).value).toBe('16.25');
  });

  it('saves the edited currency list under the currencies key', () => {
    wrap(<CurrencyLocalizationSettings />);
    fireEvent.change(within(rowFor('GHS')).getByTestId('input'), { target: { value: '16.25' } });
    fireEvent.click(screen.getByText('Save Changes'));
    expect(settings.save.mutate).toHaveBeenCalledTimes(1);
    const [payload] = (settings.save.mutate as any).mock.calls[0];
    expect(payload.key).toBe('currencies');
    expect(payload.value).toHaveLength(9);
    expect(payload.value.find((c: any) => c.code === 'GHS').rate_to_usd).toBe(16.25);
  });

  it('adopts persisted currencies and default over the built-in list', () => {
    settings.byKey = {
      currencies: {
        data: [{ code: 'ZMW', name: 'Zambian Kwacha', symbol: 'ZK', rate_to_usd: 26.4, is_enabled: true }],
        isLoading: false,
        error: null,
      },
      default_currency: { data: 'ZMW', isLoading: false, error: null },
    };
    wrap(<CurrencyLocalizationSettings />);
    expect(within(rowFor('ZMW')).getByText('Zambian Kwacha')).toBeTruthy();
    expect(within(rowFor('ZMW')).getByText('Default')).toBeTruthy();
    expect(screen.queryByText('Kenyan Shilling')).toBeNull();
  });

  it('shows the loading shell while either settings query is in flight', () => {
    settings.byKey = { languages: { data: undefined, isLoading: true, error: null } };
    wrap(<CurrencyLocalizationSettings />);
    expect(screen.getByTestId('dashboardlayout')).toBeTruthy();
    expect(screen.queryByText('Currency & Localization')).toBeNull();
  });

  it('renders the error state when a settings query fails', () => {
    settings.byKey = { default_language: { data: undefined, isLoading: false, error: new Error('boom') } };
    wrap(<CurrencyLocalizationSettings />);
    expect(screen.getByTestId('errorstate')).toBeTruthy();
    expect(screen.queryByText('Currency & Localization')).toBeNull();
  });
});
