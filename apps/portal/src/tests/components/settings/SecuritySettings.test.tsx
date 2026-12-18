import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  updateSettings: vi.fn(),
  securitySettings: {
    two_factor_enabled: false,
    two_factor_method: 'sms' as const,
    session_timeout_minutes: 30,
    auto_logout_enabled: true,
    remember_device_enabled: true,
    profile_visibility: 'school' as const,
    data_sharing_enabled: false,
    analytics_tracking_enabled: true,
    login_alerts_enabled: true,
    password_change_alerts_enabled: true,
    security_alerts_enabled: true,
  },
}));
const securityFx = vi.hoisted(() => ({ state: { value: {} as any }, refetch: vi.fn() }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/hooks/useSecuritySettings', () => ({
  useSecuritySettings: () => securityFx.state.value,
}));

vi.mock('@/hooks/useMFASettings', () => ({
  useMFASettings: () => ({
    settings: { enabled: true, verified: true, method: 'totp' },
    isLoading: false,
  }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="cardcontent" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="cardheader" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <div data-testid="cardtitle" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => (
    <button data-testid="button" {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => (
    <div data-testid="input" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => (
    <div data-testid="label" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => (
    <div data-testid="switch" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: ({ children, ...props }: any) => (
    <div data-testid="separator" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => (
    <div data-testid="select" {...props}>
      {children}
    </div>
  ),
  SelectContent: ({ children, ...props }: any) => (
    <div data-testid="selectcontent" {...props}>
      {children}
    </div>
  ),
  SelectItem: ({ children, ...props }: any) => (
    <div data-testid="selectitem" {...props}>
      {children}
    </div>
  ),
  SelectTrigger: ({ children, ...props }: any) => (
    <div data-testid="selecttrigger" {...props}>
      {children}
    </div>
  ),
  SelectValue: ({ children, ...props }: any) => (
    <div data-testid="selectvalue" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/settings/PasswordSettings', () => ({
  PasswordSettings: (props: any) => (
    <div data-testid="PasswordSettings">{props.children || 'PasswordSettings'}</div>
  ),
}));

vi.mock('@/components/settings/PrivacyAndAlertSettings', () => ({
  PrivacySettings: (props: any) => (
    <div data-testid="PrivacySettings">{props.children || 'PrivacySettings'}</div>
  ),
  SecurityAlertSettings: (props: any) => (
    <div data-testid="SecurityAlertSettings">{props.children || 'SecurityAlertSettings'}</div>
  ),
}));

import { SecuritySettings } from '@/components/settings/SecuritySettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('SecuritySettings', () => {
  beforeEach(() => {
    mocks.updateSettings.mockClear();
    securityFx.refetch.mockClear();
    securityFx.state.value = {
      settings: mocks.securitySettings,
      isLoading: false,
      isError: false,
      error: null,
      refetch: securityFx.refetch,
      updateSettings: { mutate: mocks.updateSettings, isPending: false },
    };
  });

  it('shows only a spinner while preferences load, then the password, privacy and alert sections with Save', () => {
    securityFx.state.value = { ...securityFx.state.value, isLoading: true };
    const { rerender } = wrap(<SecuritySettings />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByTestId('PasswordSettings')).toBeNull();
    expect(screen.queryByText('Save Security Settings')).toBeNull();

    securityFx.state.value = { ...securityFx.state.value, isLoading: false };
    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter><SecuritySettings /></MemoryRouter>
      </QueryClientProvider>
    );
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByTestId('PasswordSettings')).toBeInTheDocument();
    expect(screen.getByTestId('PrivacySettings')).toBeInTheDocument();
    expect(screen.getByTestId('SecurityAlertSettings')).toBeInTheDocument();
    expect(screen.getByText('Save Security Settings')).toBeInTheDocument();
    expect(mocks.updateSettings).not.toHaveBeenCalled();
  });

  it('states the authenticator policy without inventing a verified factor status', () => {
    const { container } = wrap(<SecuritySettings />);

    // feature-05 FR-004 / US-05.4 (d7ccb71ef6): factor state is provider-owned
    // and the BFF exposes no factor-status read yet (O-05-MFA-LIST), so the
    // card states the rule and links to the ceremony instead of claiming a
    // status it cannot verify. Mirrors SecuritySettingsPage.test.tsx.
    expect(container.textContent).toContain(
      'Set up two authenticator apps or devices. If you lose one, you can still sign in with the other.'
    );
    expect(container.textContent).not.toContain('MFA is active and verified');
    expect(container.textContent).not.toContain('Enable 2FA');
  });

  it('does not persist MFA enrollment as a security preference', () => {
    const { getByText } = wrap(<SecuritySettings />);

    fireEvent.click(getByText('Save Security Settings'));

    expect(mocks.updateSettings).toHaveBeenCalledWith(
      expect.not.objectContaining({
        two_factor_enabled: expect.anything(),
        two_factor_method: expect.anything(),
      })
    );
  });

  it('shows a preference read failure and refuses to expose Save', () => {
    securityFx.state.value = {
      settings: undefined,
      isLoading: false,
      isError: true,
      error: new Error('offline'),
      refetch: securityFx.refetch,
      updateSettings: { mutate: mocks.updateSettings, isPending: false },
    };
    wrap(<SecuritySettings />);
    expect(screen.getByText('Security preferences unavailable')).toBeTruthy();
    expect(screen.queryByText('Save Security Settings')).toBeNull();
    expect(mocks.updateSettings).not.toHaveBeenCalled();
  });
});
