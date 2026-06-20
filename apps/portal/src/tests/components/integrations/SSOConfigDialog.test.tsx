import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, isLoading: false, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/settings', () => ({
  fetchSsoSettings: vi.fn().mockResolvedValue(null),
  upsertSsoSettings: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/lib/services/authService', () => ({
  signInWithOAuth: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/components/integrations/OAuthTabContent', () => ({
  OAuthTabContent: ({ formData, onChange, callbackUrl }: any) => (
    <div data-testid="oauth-tab-content">
      <span data-testid="oauth-provider">{formData.provider}</span>
      <span data-testid="callback-url">{callbackUrl}</span>
    </div>
  ),
}));

vi.mock('@/components/integrations/SAMLTabContent', () => ({
  SAMLTabContent: ({ formData, onChange }: any) => (
    <div data-testid="saml-tab-content">
      <span>{formData.entity_id}</span>
    </div>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange }: any) => (
    <div data-testid="tabs" data-value={value}>
      <div data-testid="tabs-inner" onClick={() => {}}>{children}</div>
    </div>
  ),
  TabsList: ({ children, ...props }: any) => <div data-testid="tabs-list" {...props}>{children}</div>,
  TabsTrigger: ({ children, value, ...props }: any) => (
    <button data-testid={`tab-trigger-${value}`} {...props}>{children}</button>
  ),
  TabsContent: ({ children, value, ...props }: any) => (
    <div data-testid={`tab-content-${value}`} {...props}>{children}</div>
  ),
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner" />,
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>
);

describe('SSOConfigDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when open=false', async () => {
    const { SSOConfigDialog } = await import('@/components/integrations/SSOConfigDialog');
    const { container } = render(<Wrapper><SSOConfigDialog open={false} onOpenChange={vi.fn()} /></Wrapper>);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', async () => {
    const { SSOConfigDialog } = await import('@/components/integrations/SSOConfigDialog');
    render(<Wrapper><SSOConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByTestId('dialog')).toBeDefined();
  });

  it('renders the SSO dialog title', async () => {
    const { SSOConfigDialog } = await import('@/components/integrations/SSOConfigDialog');
    render(<Wrapper><SSOConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Single Sign-On (SSO) Configuration')).toBeDefined();
  });

  it('renders loading spinner while fetching SSO settings', async () => {
    const { SSOConfigDialog } = await import('@/components/integrations/SSOConfigDialog');
    render(<Wrapper><SSOConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    // isLoading=true initially (query is enabled & fetching)
    expect(screen.getByTestId('loading-spinner')).toBeDefined();
  });

  it('renders dialog-footer when open', async () => {
    const { SSOConfigDialog } = await import('@/components/integrations/SSOConfigDialog');
    render(<Wrapper><SSOConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByTestId('dialog-footer')).toBeDefined();
  });

  it('renders SSO description text', async () => {
    const { SSOConfigDialog } = await import('@/components/integrations/SSOConfigDialog');
    render(<Wrapper><SSOConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText(/Configure SSO authentication/i)).toBeDefined();
  });

  it('renders Cancel button', async () => {
    const { SSOConfigDialog } = await import('@/components/integrations/SSOConfigDialog');
    render(<Wrapper><SSOConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Cancel')).toBeDefined();
  });

  it('calls onOpenChange(false) when Cancel clicked', async () => {
    const { SSOConfigDialog } = await import('@/components/integrations/SSOConfigDialog');
    const onOpenChange = vi.fn();
    render(<Wrapper><SSOConfigDialog open={true} onOpenChange={onOpenChange} /></Wrapper>);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders Save OAuth Configuration button', async () => {
    const { SSOConfigDialog } = await import('@/components/integrations/SSOConfigDialog');
    render(<Wrapper><SSOConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Save OAuth Configuration')).toBeDefined();
  });

  it('maps the "microsoft" provider to Supabase "azure" when testing the connection', async () => {
    const { fetchSsoSettings } = await import('@/lib/api/settings');
    const { signInWithOAuth } = await import('@/lib/services/authService');
    (fetchSsoSettings as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      provider_type: 'oauth',
      provider: 'microsoft',
      client_id: 'cid',
      client_secret: 'secret',
      redirect_uri: '',
      is_enabled: true,
    });

    const { SSOConfigDialog } = await import('@/components/integrations/SSOConfigDialog');
    render(<Wrapper><SSOConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);

    await waitFor(() => {
      expect(screen.getByTestId('oauth-provider').textContent).toBe('microsoft');
    });
    fireEvent.click(screen.getByText('Test Connection'));

    await waitFor(() => {
      expect(signInWithOAuth).toHaveBeenCalledWith(
        'azure',
        expect.objectContaining({ redirectTo: expect.stringContaining('/auth/callback') }),
      );
    });
  });

  it('keeps the "google" provider mapped to Supabase "google" when testing the connection', async () => {
    const { fetchSsoSettings } = await import('@/lib/api/settings');
    const { signInWithOAuth } = await import('@/lib/services/authService');
    (fetchSsoSettings as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      provider_type: 'oauth',
      provider: 'google',
      client_id: 'cid',
      client_secret: 'secret',
      redirect_uri: '',
      is_enabled: true,
    });

    const { SSOConfigDialog } = await import('@/components/integrations/SSOConfigDialog');
    render(<Wrapper><SSOConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);

    await waitFor(() => {
      expect(screen.getByTestId('oauth-provider').textContent).toBe('google');
    });
    fireEvent.click(screen.getByText('Test Connection'));

    await waitFor(() => {
      expect(signInWithOAuth).toHaveBeenCalledWith(
        'google',
        expect.objectContaining({ redirectTo: expect.stringContaining('/auth/callback') }),
      );
    });
  });
});
