import { describe, it, expect, vi, beforeEach } from 'vitest';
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

const webhooksState = vi.hoisted(() => ({
  current: { webhooks: [] as any, isLoading: false, error: null as Error | null, isError: false },
}));

vi.mock('@/hooks/useWebhooks', () => ({
  useWebhooks: () => ({
    ...webhooksState.current,
    createWebhook: vi.fn(),
    updateWebhook: vi.fn(),
    deleteWebhook: vi.fn(),
  }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, title, message, ...props }: any) => (
    <div data-testid="errorstate" {...props}>
      <span data-testid="errorstate-title">{title}</span>
      <span data-testid="errorstate-message">{message}</span>
      {children}
    </div>
  ),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => <div data-testid="switch" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ children, ...props }: any) => <div data-testid="checkbox" {...props}>{children}</div>
}));

vi.mock('@/pages/admin/WebhookCreateDialog', () => ({
  WebhookCreateDialog: (props: any) => <div data-testid="WebhookCreateDialog">{props.children || 'WebhookCreateDialog'}</div>
}));

import WebhooksManagement from '@/pages/admin/WebhooksManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  webhooksState.current = { webhooks: [], isLoading: false, error: null, isError: false };
});

describe('WebhooksManagement', () => {
  it('shows the empty endpoint manager with Add Webhook when the read succeeds with no endpoints', () => {
    const { getByText, queryByTestId } = wrap(<WebhooksManagement />);
    expect(getByText('No webhook endpoints configured')).toBeTruthy();
    expect(getByText('Add Webhook')).toBeTruthy();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  // Regression for R27-04: when useWebhooks surfaces an error (the feature is
  // genuinely unbuilt), the page must render the honest "not available" state
  // instead of the fake working-but-empty manager with an "Add webhook" button.
  it('renders the honest not-available state when the hook surfaces an error', () => {
    webhooksState.current.error = new Error('This feature is not available yet.');
    webhooksState.current.isError = true;
    const { getByTestId, queryByText } = wrap(<WebhooksManagement />);
    expect(getByTestId('errorstate')).toBeTruthy();
    expect(getByTestId('errorstate-title').textContent).toBe('Webhooks are not available yet');
    // The fake empty manager must NOT render alongside the honest error state.
    expect(queryByText('No webhook endpoints configured')).toBeNull();
    expect(queryByText('Add your first webhook')).toBeNull();
  });

  it('does not leak the raw error object into ErrorState (honest, not scary)', () => {
    webhooksState.current.error = new Error('This feature is not available yet.');
    webhooksState.current.isError = true;
    const { getByTestId } = wrap(<WebhooksManagement />);
    // No `error` prop is forwarded, so no raw stack/details can surface.
    expect(getByTestId('errorstate').getAttribute('error')).toBeNull();
  });
});
