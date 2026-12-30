import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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

const whiteLabelState = vi.hoisted(() => ({ data: null as Record<string, unknown> | null }));
const saveWhiteLabel = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: () => ({ data: whiteLabelState.data, isLoading: false, error: null }),
  useSavePlatformSettingsValue: () => ({ mutate: saveWhiteLabel, isPending: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => <div data-testid="switch" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/pages/platform/WhiteLabelColorsTab', () => ({
  WhiteLabelColorsTab: (props: any) => <div data-testid="WhiteLabelColorsTab">{props.children || 'WhiteLabelColorsTab'}</div>
}));

import WhiteLabelSettings from '@/pages/platform/WhiteLabelSettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('WhiteLabelSettings', () => {
  it('loads the stored whitelabel config into the form and saves it back under the whitelabel key', () => {
    const stored = {
      platform_name: 'Acme Schools',
      platform_tagline: 'Learning first',
      primary_color: '#112233',
      secondary_color: '#445566',
      accent_color: '#778899',
      enable_custom_domains: true,
      default_domain: 'acme.example',
      footer_text: 'Acme footer',
      support_email: 'help@acme.example',
      support_phone: '+254700000000',
    };
    whiteLabelState.data = stored;
    saveWhiteLabel.mockClear();
    wrap(<WhiteLabelSettings />);

    expect(screen.getByText('White-Label Settings')).toBeTruthy();
    expect(screen.getByTestId('whitelabel-not-applied')).toBeTruthy();
    const values = screen.getAllByTestId('input').map((input) => input.getAttribute('value'));
    expect(values).toContain('Acme Schools');
    expect(values).toContain('acme.example');
    expect(saveWhiteLabel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Save Changes'));
    expect(saveWhiteLabel).toHaveBeenCalledWith({ key: 'whitelabel', value: stored }, expect.any(Object));
  });

  it('starts an empty store with neutral blanks and never saves developer identity', () => {
    whiteLabelState.data = null;
    saveWhiteLabel.mockClear();
    wrap(<WhiteLabelSettings />);

    expect(screen.getAllByTestId('input').every((input) => input.getAttribute('value') === '')).toBe(true);
    fireEvent.click(screen.getByText('Save Changes'));
    expect(saveWhiteLabel).toHaveBeenCalledWith(
      {
        key: 'whitelabel',
        value: expect.objectContaining({
          platform_name: '',
          default_domain: '',
          support_email: '',
          support_phone: '',
        }),
      },
      expect.any(Object),
    );
    expect(JSON.stringify(saveWhiteLabel.mock.calls[0][0])).not.toMatch(/@|\+\d{6,}/);
  });
});
