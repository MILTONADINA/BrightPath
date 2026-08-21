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

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/pages/platform/TemplatesTable', () => ({
  TemplatesStatsCards: (props: any) => <div data-testid="TemplatesStatsCards">{props.children || 'TemplatesStatsCards'}</div>,
  TemplatesTable: (props: any) => <div data-testid="TemplatesTable">{props.children || 'TemplatesTable'}</div>
}));

vi.mock('@/pages/platform/TemplateDialogs', () => ({
  EditTemplateDialog: (props: any) => <div data-testid="EditTemplateDialog">{props.children || 'EditTemplateDialog'}</div>,
  PreviewTemplateDialog: (props: any) => <div data-testid="PreviewTemplateDialog">{props.children || 'PreviewTemplateDialog'}</div>
}));

import EmailTemplatesManager from '@/pages/platform/EmailTemplatesManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EmailTemplatesManager', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<EmailTemplatesManager />);
    expect(container).toBeTruthy();
  });
});
