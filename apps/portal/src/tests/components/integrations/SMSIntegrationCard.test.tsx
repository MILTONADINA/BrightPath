import { beforeEach, describe, it, expect, vi } from 'vitest';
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

vi.mock('@/lib/external-links', () => ({
  getExternalLink: vi.fn()
}));

vi.mock('@/lib/integration-validation', () => ({
  smsConfigSchema: vi.fn()
}));

const smsApi = vi.hoisted(() => ({ fetchSmsSettings: vi.fn(), upsertSmsSettings: vi.fn() }));
vi.mock('@/lib/api/settings', () => ({
  fetchSmsSettings: smsApi.fetchSmsSettings,
  upsertSmsSettings: smsApi.upsertSmsSettings,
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
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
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

import { SMSIntegrationCard } from '@/components/integrations/SMSIntegrationCard';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SMSIntegrationCard', () => {
  beforeEach(() => {
    smsApi.fetchSmsSettings.mockReset();
    smsApi.upsertSmsSettings.mockReset();
  });

  it('loads the SMS settings and reports Not Configured when no sender is saved', async () => {
    smsApi.fetchSmsSettings.mockResolvedValue({ sender_id: '', is_configured: false, is_active: false });
    const { findByText, queryByText } = wrap(<SMSIntegrationCard />);
    expect(await findByText('Not Configured')).toBeInTheDocument();
    expect(queryByText('Configured')).toBeNull();
    expect(smsApi.fetchSmsSettings).toHaveBeenCalledTimes(1);
    expect(smsApi.upsertSmsSettings).not.toHaveBeenCalled();
  });

  it('reports Configured when the backend has a sender id and a stored key', async () => {
    smsApi.fetchSmsSettings.mockResolvedValue({ sender_id: 'BRIGHTPATH', is_configured: true, is_active: true });
    const { findByText, queryByText } = wrap(<SMSIntegrationCard />);
    expect(await findByText('Configured')).toBeInTheDocument();
    expect(queryByText('Not Configured')).toBeNull();
  });
});
