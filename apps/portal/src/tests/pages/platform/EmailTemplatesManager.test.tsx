import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

const templateState = vi.hoisted(() => ({ data: null as any }));
const saveTemplate = vi.hoisted(() => vi.fn());
const deleteTemplate = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: () => ({ data: templateState.data, isLoading: false, error: null }),
  useSavePlatformSettingsArrayItem: () => ({ mutate: saveTemplate, isPending: false }),
  useDeletePlatformSettingsArrayItem: () => ({ mutate: deleteTemplate }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/pages/platform/TemplatesTable', () => ({
  TemplatesStatsCards: () => <div data-testid="TemplatesStatsCards" />,
  TemplatesTable: (props: any) => <button onClick={() => props.onDelete('missing-template')}>Delete template</button>
}));

vi.mock('@/pages/platform/TemplateDialogs', () => ({
  EditTemplateDialog: (props: any) => props.open ? (
    <div data-testid="EditTemplateDialog">
      <button onClick={() => props.onTemplateChange({ ...props.template, name: 'Authored Template', body: 'Hello {{name}}' })}>Author template</button>
      <button onClick={props.onSave}>Save template</button>
    </div>
  ) : null,
  PreviewTemplateDialog: () => null,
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

  it('does not expose disconnected template persistence controls (INV-TRUTH-003)', () => {
    templateState.data = null;
    saveTemplate.mockClear();
    deleteTemplate.mockClear();
    wrap(<EmailTemplatesManager />);

    expect(screen.getByTestId('template-backend-unavailable')).toHaveTextContent(
      'notification delivery does not read platform settings',
    );
    expect(screen.queryByText('New Template')).not.toBeInTheDocument();
    expect(screen.queryByText('Delete template')).not.toBeInTheDocument();
    expect(saveTemplate).not.toHaveBeenCalled();
    expect(deleteTemplate).not.toHaveBeenCalled();
  });
});
