import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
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
vi.mock('@/hooks/useIntegrations', () => ({
  useMpesaSettings: () => ({ data: null, isLoading: false }),
  useSaveMpesaSettings: () => ({ mutate: vi.fn(), isPending: false }),
  useTestMpesaConnection: () => ({ mutate: vi.fn(), isPending: false }),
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

vi.mock('@/pages/admin/IntegrationsMpesaConfig', () => ({ MpesaConfigCard: () => <div data-testid="mpesacard" /> }));
vi.mock('@/pages/admin/IntegrationsApiKeys', () => ({ ApiKeysCard: () => <div data-testid="apikeyscard" /> }));

import Integrations from '@/pages/admin/Integrations';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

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
