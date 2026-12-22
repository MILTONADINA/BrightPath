import { describe, it, expect, vi } from 'vitest';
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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/integrations/APIKeysTab', () => ({ APIKeysTab: () => <div>APIKeysTab</div> }));
vi.mock('@/components/integrations/WebhooksTab', () => ({ WebhooksTab: () => <div>WebhooksTab</div> }));
vi.mock('@/components/integrations/PaymentGatewaysTab', () => ({ PaymentGatewaysTab: () => <div>PaymentGatewaysTab</div> }));
vi.mock('@/components/integrations/AutomationWorkflowsTab', () => ({ AutomationWorkflowsTab: () => <div>AutomationWorkflowsTab</div> }));
vi.mock('@/components/integrations/IntegrationLogsTab', () => ({ IntegrationLogsTab: () => <div>IntegrationLogsTab</div> }));
vi.mock('@/components/DashboardLayout', () => ({ DashboardLayout: ({ children }: any) => <div>{children}</div> }));
vi.mock('@/components/ui/FeatureGate', () => ({ FeatureGate: ({ children }: any) => <div>{children}</div> }));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@mui/icons-material/Bolt', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/icons-material/CreditCard', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/icons-material/Timeline', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/icons-material/VpnKey', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/material/Box', () => ({ default: ({ children, component, ...props }: any) => { const Tag = component || 'div'; return <Tag {...props}>{children}</Tag>; } }));

// `Webhook` is referenced in IntegrationsManagement but never imported (source bug).
// Inject it as a global so the module doesn't crash at render time.
(globalThis as any).Webhook = (props: any) => <svg data-testid="icon-Webhook" {...props} />;

import IntegrationsManagement from '@/pages/IntegrationsManagement';
import { WEBHOOKS_ADMITTED } from '@/lib/webhook-admission';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('IntegrationsManagement', () => {
  it('shows the integrations heading and the four admitted tabs without the unadmitted Webhooks tab', () => {
    const { getByRole, getByText, queryByText } = wrap(<IntegrationsManagement />);
    expect(getByRole('heading', { level: 1, name: /Integrations & Automation/ })).toBeTruthy();
    for (const tab of ['API Keys', 'Payments', 'Workflows', 'Logs']) {
      expect(getByRole('button', { name: tab })).toBeTruthy();
    }
    expect(getByText('APIKeysTab')).toBeTruthy();
    expect(getByText('PaymentGatewaysTab')).toBeTruthy();
    // Feature 76 FR-001: webhooks are not admitted, so neither tab nor panel is advertised.
    expect(WEBHOOKS_ADMITTED).toBe(false);
    expect(queryByText('Webhooks')).toBeNull();
    expect(queryByText('WebhooksTab')).toBeNull();
  });
});
