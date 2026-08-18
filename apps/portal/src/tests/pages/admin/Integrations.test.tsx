import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));

vi.mock('@/hooks/useAPIKeys', () => ({
  useAPIKeys: () => ({ apiKeys: [], isLoading: false, createAPIKey: vi.fn(), revokeAPIKey: vi.fn() }),
}));
// Mutable so each test can drive the exact server view the page must react to.
const mpesa = vi.hoisted(() => ({
  data: null as Record<string, unknown> | null,
  save: vi.fn(),
  test: vi.fn(),
}));
vi.mock('@/hooks/useIntegrations', () => ({
  useMpesaSettings: () => ({ data: mpesa.data, isLoading: false }),
  useSaveMpesaSettings: () => ({ mutate: mpesa.save, isPending: false }),
  useTestMpesaConnection: () => ({ mutate: mpesa.test, isPending: false }),
}));

vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: ({ children, ...p }: any) => <div data-testid="pageheader" {...p}>{children}</div> }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="cardcontent" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="cardheader" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="cardtitle" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="carddescription" {...p}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...p }: any) => <span data-testid="badge" {...p}>{children}</span> }));

vi.mock('@/components/integrations/SMSConfigDialog', () => ({ SMSConfigDialog: () => <div data-testid="smsdialog" /> }));
vi.mock('@/components/integrations/WhatsAppConfigDialog', () => ({ WhatsAppConfigDialog: () => <div data-testid="whatsappdialog" /> }));
vi.mock('@/components/integrations/SSOConfigDialog', () => ({ SSOConfigDialog: () => <div data-testid="ssodialog" /> }));
vi.mock('@/components/integrations/EmailConfigDialog', () => ({ EmailConfigDialog: () => <div data-testid="emaildialog" /> }));

// Surface the props the page derives, so the seeded form state is assertable.
vi.mock('@/pages/admin/IntegrationsMpesaConfig', () => ({
  MpesaConfigCard: ({ mpesaForm, isConfigured, onSaveConfiguration, onTestConnection }: any) => (
    <div
      data-testid="mpesacard"
      data-enabled={String(mpesaForm.is_enabled)}
      data-configured={String(isConfigured)}
      data-shortcode={String(mpesaForm.shortcode)}
    >
      <button data-testid="save-mpesa" onClick={onSaveConfiguration}>save</button>
      <button data-testid="test-mpesa" onClick={onTestConnection}>test</button>
    </div>
  ),
}));
vi.mock('@/pages/admin/IntegrationsApiKeys', () => ({ ApiKeysCard: () => <div data-testid="apikeyscard" /> }));

import { toast } from 'sonner';
import Integrations from '@/pages/admin/Integrations';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// Distinct, tagged fixtures: no value can pass by coincidence with another.
const CONFIGURED_BUT_OFF = {
  id: 'gw-off',
  shortcode: '174379',
  consumer_key: 'ck-tagged-off',
  environment: 'production',
  is_configured: true,
  is_enabled: false,
};
const CONFIGURED_AND_LIVE = {
  id: 'gw-live',
  shortcode: '600555',
  consumer_key: 'ck-tagged-live',
  environment: 'production',
  is_configured: true,
  is_enabled: true,
};

beforeEach(() => {
  mpesa.data = null;
  vi.clearAllMocks();
});

describe('Integrations', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<Integrations />);
    expect(container).toBeTruthy();
  });

  it('renders Integrations page header', () => {
    const { getByTestId } = wrap(<Integrations />);
    expect(getByTestId('pageheader')).toBeTruthy();
  });

  it('renders MpesaConfigCard and ApiKeysCard', () => {
    const { getByTestId } = wrap(<Integrations />);
    expect(getByTestId('mpesacard')).toBeTruthy();
    expect(getByTestId('apikeyscard')).toBeTruthy();
  });
});

// F0308 — the M-Pesa card must report the state charge initiation actually
// gates on (payment_gateway_settings.is_active, surfaced as `is_enabled`), not
// merely whether credentials are stored (`is_configured`).
describe('Integrations — M-Pesa enablement is the server flag, not "has credentials"', () => {
  it('REGRESSION: reports a configured-but-disabled gateway as payments off, never Active', () => {
    mpesa.data = CONFIGURED_BUT_OFF;
    const { getByText, queryByText } = wrap(<Integrations />);
    expect(getByText('Payments off')).toBeTruthy();
    expect(queryByText('Active')).toBeNull();
  });

  it('REGRESSION: seeds the enable switch from the server enablement flag, so saving a disabled gateway cannot re-enable collection', () => {
    mpesa.data = CONFIGURED_BUT_OFF;
    const { getByTestId } = wrap(<Integrations />);
    expect(getByTestId('mpesacard').getAttribute('data-enabled')).toBe('false');

    fireEvent.click(getByTestId('save-mpesa'));
    expect(mpesa.save).toHaveBeenCalledTimes(1);
    const saved = mpesa.save.mock.calls[0][0];
    expect(saved.formData.shortcode).toBe('174379');
    expect(saved.formData.is_enabled).toBe(false);
  });

  it('PRESERVATION: keeps a live gateway Active and preserves its enabled state on save', () => {
    mpesa.data = CONFIGURED_AND_LIVE;
    const { getByText, getByTestId, queryByText } = wrap(<Integrations />);
    expect(getByText('Active')).toBeTruthy();
    expect(queryByText('Payments off')).toBeNull();
    expect(getByTestId('mpesacard').getAttribute('data-enabled')).toBe('true');

    fireEvent.click(getByTestId('save-mpesa'));
    expect(mpesa.save).toHaveBeenCalledTimes(1);
    const saved = mpesa.save.mock.calls[0][0];
    expect(saved.formData.shortcode).toBe('600555');
    expect(saved.formData.is_enabled).toBe(true);
  });

  it('PRESERVATION: an unconfigured tenant still renders as Inactive with a Set Up action and no fabricated enablement', () => {
    mpesa.data = null;
    const { getByTestId, getAllByText, queryByText } = wrap(<Integrations />);
    expect(getByTestId('mpesacard').getAttribute('data-configured')).toBe('false');
    expect(getByTestId('mpesacard').getAttribute('data-enabled')).toBe('false');
    expect(queryByText('Active')).toBeNull();
    expect(queryByText('Payments off')).toBeNull();
    const setUp = getAllByText('Set Up');
    expect(setUp.length).toBeGreaterThan(0);
  });

  it('REGRESSION: runs the connection test for a configured tenant even though its secrets are never returned', () => {
    mpesa.data = CONFIGURED_BUT_OFF;
    const { getByTestId } = wrap(<Integrations />);
    fireEvent.click(getByTestId('test-mpesa'));
    // The backend probes the STORED credentials, so the always-blank secret
    // inputs must not block the one control that reveals stale credentials.
    expect(mpesa.test).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('PRESERVATION: still refuses to test an unconfigured tenant with empty credentials', () => {
    mpesa.data = null;
    const { getByTestId } = wrap(<Integrations />);
    fireEvent.click(getByTestId('test-mpesa'));
    expect(mpesa.test).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Please fill in all required M-Pesa credentials');
  });
});
