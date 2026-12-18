import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: vi.fn() },
}));

vi.mock('@/lib/external-links', () => ({
  getExternalLink: vi.fn()
}));

vi.mock('@/lib/integration-validation', () => ({
  mpesaConfigSchema: vi.fn()
}));

const mockFetchMpesaSettings = vi.fn();
const mockUpsertMpesaSettings = vi.fn();
vi.mock('@/lib/api/settings', () => ({
  fetchMpesaSettings: (...args: unknown[]) => mockFetchMpesaSettings(...args),
  upsertMpesaSettings: (...args: unknown[]) => mockUpsertMpesaSettings(...args),
  UpsertMpesaSettingsPayload: vi.fn(),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => <div data-testid="switch" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import { MpesaIntegrationCard } from '@/components/integrations/MpesaIntegrationCard';

const makeClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeClient()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MpesaIntegrationCard', () => {
  it('shows Not Configured when the backend has no M-Pesa settings', async () => {
    mockFetchMpesaSettings.mockResolvedValue(null);
    wrap(<MpesaIntegrationCard />);
    expect(await screen.findByText('Not Configured')).toBeInTheDocument();
    expect(screen.queryByText('Configured')).toBeNull();
    expect(mockFetchMpesaSettings).toHaveBeenCalledTimes(1);
  });

  it('renders the configured state from the backend safe-view is_configured flag', async () => {
    // safeMpesaView: no consumer_secret/passkey, is_configured true, non-secret
    // consumer_key/shortcode returned.
    mockFetchMpesaSettings.mockResolvedValue({
      id: 'mp1',
      shortcode: '174379',
      consumer_key: 'pub-key',
      environment: 'sandbox',
      is_configured: true,
    });

    const { findAllByTestId } = wrap(<MpesaIntegrationCard />);

    // The fetchMpesaSettings query starts unresolved (the badge initially shows
    // "Not Configured"); wait until the safe-view resolves and the badge flips to
    // the configured state driven by is_configured (secrets are never returned).
    await waitFor(() => {
      const badges = screen.getAllByTestId('badge');
      expect(
        badges.some(
          (b) =>
            /Configured/.test(b.textContent || '') &&
            !/Not Configured/.test(b.textContent || ''),
        ),
      ).toBe(true);
    });
    expect(screen.queryByText(/Not Configured/)).toBeNull();

    // Secret inputs show the blank-on-edit "(saved)" placeholder, never a value.
    const inputs = await findAllByTestId('input');
    const secretInput = inputs.find((i) => i.getAttribute('id') === 'consumerSecret') as HTMLInputElement | undefined;
    expect(secretInput).toBeTruthy();
    expect(secretInput?.value || '').toBe('');
    expect(secretInput?.getAttribute('placeholder') || '').toMatch(/leave blank to keep/i);
  });
});
