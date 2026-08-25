import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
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

const apiKeysQuery = vi.hoisted(() => ({
  error: null as Error | null,
  refetch: vi.fn(),
  create: vi.fn(),
  revoke: vi.fn(),
  keys: [] as Array<{ id: string; name: string; is_active: boolean }>,
  issuanceAvailable: false,
}));
vi.mock('@/hooks/useAPIKeys', () => ({
  useAPIKeys: () => ({
    apiKeys: apiKeysQuery.keys,
    isLoading: false,
    error: apiKeysQuery.error,
    refetch: apiKeysQuery.refetch,
    enforcement: {
      authenticates_requests: false, scopes_enforced: false,
      rate_limit_enforced: false, expiry_enforced: false,
      notes: ['No request path accepts API keys'],
    },
    issuanceAvailable: apiKeysQuery.issuanceAvailable,
    createAPIKey: apiKeysQuery.create,
    revokeAPIKey: apiKeysQuery.revoke,
  }),
}));
// Mutable so each test can drive the exact server view the page must react to.
const mpesa = vi.hoisted(() => ({
  data: null as Record<string, unknown> | null,
  error: null as Error | null,
  refetch: vi.fn(),
  save: vi.fn(),
  test: vi.fn(),
}));
const whatsapp = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('@/hooks/useIntegrations', () => ({
  useMpesaSettings: () => ({ data: mpesa.data, isLoading: false, error: mpesa.error, refetch: mpesa.refetch }),
  useSaveMpesaSettings: () => ({ mutate: mpesa.save, isPending: false }),
  useTestMpesaConnection: () => ({ mutate: mpesa.test, isPending: false }),
}));
vi.mock('@/lib/api/settings/integrations', () => ({
  EMAIL_INTEGRATION_AVAILABLE: false,
  SSO_INTEGRATION_AVAILABLE: false,
  fetchWhatsappSettings: (...args: unknown[]) => whatsapp.fetch(...args),
}));

vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: ({ children, ...p }: any) => <div data-testid="pageheader" {...p}>{children}</div> }));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <button data-testid="error-state" onClick={retry}>{title}</button>,
}));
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
vi.mock('@/components/integrations/APIKeySecretDialog', () => ({
  APIKeySecretDialog: ({ issued }: any) => issued
    ? <div data-testid="api-key-secret">{issued.secret}</div>
    : null,
}));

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
vi.mock('@/pages/admin/IntegrationsApiKeys', () => ({
  ApiKeysCard: ({ issuanceAvailable, onRegenerateKey }: any) => (
    <button
      data-testid="apikeyscard"
      data-issuance-available={String(issuanceAvailable)}
      onClick={() => onRegenerateKey('production')}
    >API keys</button>
  ),
}));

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
  vi.clearAllMocks();
  qc.clear();
  mpesa.data = null;
  mpesa.error = null;
  apiKeysQuery.error = null;
  apiKeysQuery.keys = [];
  apiKeysQuery.issuanceAvailable = false;
  apiKeysQuery.create.mockResolvedValue({
    key: { id: 'issued-key', name: 'Production API Key', is_active: true },
    secret: 'bp_once_only_secret',
    enforcement: {
      authenticates_requests: true, scopes_enforced: true,
      rate_limit_enforced: true, expiry_enforced: true, notes: [],
    },
  });
  apiKeysQuery.revoke.mockResolvedValue(undefined);
  whatsapp.fetch.mockResolvedValue(null);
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

  it('cannot regenerate a key while the backend reports no authentication consumer', () => {
    const { getByTestId } = wrap(<Integrations />);
    const card = getByTestId('apikeyscard');
    expect(card).toHaveAttribute('data-issuance-available', 'false');

    fireEvent.click(card);

    expect(toast.error).toHaveBeenCalledWith(
      'API-key issuance is unavailable until request authentication is implemented',
    );
    expect(apiKeysQuery.create).not.toHaveBeenCalled();
    expect(apiKeysQuery.revoke).not.toHaveBeenCalled();
  });

  it('REGRESSION INV-TRUTH-014: presents the one-time secret returned by key issuance', async () => {
    apiKeysQuery.issuanceAvailable = true;

    const { getByTestId, findByTestId } = wrap(<Integrations />);
    fireEvent.click(getByTestId('apikeyscard'));

    expect(await findByTestId('api-key-secret')).toHaveTextContent('bp_once_only_secret');
    expect(apiKeysQuery.create).toHaveBeenCalledTimes(1);
  });

  it('REGRESSION INV-CONC-010: finishes revocation before creating a replacement key', async () => {
    apiKeysQuery.issuanceAvailable = true;
    apiKeysQuery.keys = [{ id: 'old-production', name: 'Production key', is_active: true }];
    let finishRevocation!: () => void;
    apiKeysQuery.revoke.mockReturnValue(new Promise<void>((resolve) => { finishRevocation = resolve; }));

    const { getByTestId } = wrap(<Integrations />);
    fireEvent.click(getByTestId('apikeyscard'));

    expect(apiKeysQuery.revoke).toHaveBeenCalledWith('old-production');
    expect(apiKeysQuery.create).not.toHaveBeenCalled();
    finishRevocation();
    await waitFor(() => expect(apiKeysQuery.create).toHaveBeenCalledTimes(1));
  });

  it('REGRESSION INV-TRUTH-001: renders a retryable error instead of an empty API-key card on a non-404 outage', () => {
    apiKeysQuery.error = new Error('API key database unavailable');

    const { getByTestId, queryByTestId } = wrap(<Integrations />);
    expect(queryByTestId('apikeyscard')).toBeNull();
    expect(getByTestId('error-state')).toHaveTextContent('API keys unavailable');

    fireEvent.click(getByTestId('error-state'));
    expect(apiKeysQuery.refetch).toHaveBeenCalledTimes(1);
  });

  it('REGRESSION INV-TRUTH-001: renders and retries an M-Pesa settings outage before status/configuration facts', () => {
    mpesa.error = new Error('M-Pesa settings unavailable');

    const { getByTestId, queryByTestId } = wrap(<Integrations />);
    expect(getByTestId('error-state')).toHaveTextContent('M-Pesa settings unavailable');
    expect(queryByTestId('mpesacard')).toBeNull();
    fireEvent.click(getByTestId('error-state'));
    expect(mpesa.refetch).toHaveBeenCalledTimes(1);
  });

  it('derives the WhatsApp status from the canonical tenant settings row', async () => {
    whatsapp.fetch.mockResolvedValue({ is_configured: true, is_active: true });

    const { findByText } = wrap(<Integrations />);

    expect(await findByText('Active')).toBeTruthy();
    expect(whatsapp.fetch).toHaveBeenCalledTimes(1);
  });

  it('fails closed when the WhatsApp settings read rejects', async () => {
    whatsapp.fetch.mockRejectedValue(new Error('WhatsApp database unavailable'));

    const { findByTestId, queryByText } = wrap(<Integrations />);
    const errorState = await findByTestId('error-state');
    expect(errorState).toHaveTextContent('WhatsApp settings unavailable');
    expect(queryByText('Inactive')).toBeNull();
    fireEvent.click(errorState);
    expect(whatsapp.fetch).toHaveBeenCalledTimes(2);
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
