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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...props }: any) => <label {...props}>{children}</label> }));
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }));
vi.mock('@/components/ui/switch', () => ({ Switch: (props: any) => <input type="checkbox" {...props} /> }));

import { StripeSettingsTab } from '@/pages/admin/StripeSettingsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultStripeSettings = {
  is_enabled: true,
  publishable_key: 'pk_test_abc',
  secret_key: 'sk_test_abc',
  webhook_secret: 'whsec_abc',
  is_test_mode: true,
};

describe('StripeSettingsTab', () => {
  const defaultProps = {
    stripeSettings: defaultStripeSettings,
    setStripeSettings: vi.fn(),
    onSave: vi.fn(),
    onTest: vi.fn(),
    isSaving: false,
    isTesting: false as string | false,
    stripeConfigured: true,
  };

  it('renders without crashing', () => {
    const { container } = wrap(<StripeSettingsTab {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Stripe Configuration title', () => {
    const { getByText } = wrap(<StripeSettingsTab {...defaultProps} />);
    expect(getByText('Stripe Configuration')).toBeTruthy();
  });

  it('shows Save Stripe Settings button', () => {
    const { getByText } = wrap(<StripeSettingsTab {...defaultProps} />);
    expect(getByText('Save Stripe Settings')).toBeTruthy();
  });

  it('shows Saving... when isSaving is true', () => {
    const { getByText } = wrap(<StripeSettingsTab {...defaultProps} isSaving={true} />);
    expect(getByText('Saving...')).toBeTruthy();
  });

  it('shows Test Connection button', () => {
    const { getByText } = wrap(<StripeSettingsTab {...defaultProps} />);
    expect(getByText('Test Connection')).toBeTruthy();
  });
});
