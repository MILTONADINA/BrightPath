import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  isError: false,
  error: null as Error | null,
  settingsOverride: undefined as null | undefined,
  settings: {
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

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useSecuritySettings', () => ({
  useSecuritySettings: () => ({
    settings: mocks.settingsOverride === null ? undefined : mocks.settings,
    isLoading: false,
    isError: mocks.isError,
    error: mocks.error,
    updateSettings: { mutate: mocks.mutate, isPending: false },
  })
}));

vi.mock('@/hooks/useMFASettings', () => ({
  useMFASettings: () => ({
    settings: { enabled: true, verified: true, method: 'totp' },
    isLoading: false,
  }),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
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

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import SecuritySettingsPage from '@/pages/settings/SecuritySettingsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SecuritySettingsPage', () => {
  it('shows the stored timeout and visibility, and Save Settings sends exactly the nine stored preferences', () => {
    mocks.mutate.mockClear();
    const { getByText } = wrap(<SecuritySettingsPage />);
    expect(getByText('30 min')).toBeTruthy();
    expect(getByText('school')).toBeTruthy();
    expect(mocks.mutate).not.toHaveBeenCalled();
    fireEvent.click(getByText('Save Settings'));
    expect(mocks.mutate).toHaveBeenCalledTimes(1);
    expect(mocks.mutate).toHaveBeenCalledWith({
      session_timeout_minutes: 30,
      auto_logout_enabled: true,
      remember_device_enabled: true,
      profile_visibility: 'school',
      data_sharing_enabled: false,
      analytics_tracking_enabled: true,
      login_alerts_enabled: true,
      password_change_alerts_enabled: true,
      security_alerts_enabled: true,
    });
  });

  it('states the authenticator policy without inventing a verified factor status', () => {
    const { container } = wrap(<SecuritySettingsPage />);
    expect(container.textContent).toContain('Set up two authenticator apps or devices. If you lose one, you can still sign in with the other.');
    expect(container.textContent).not.toContain('MFA is active and verified');
    expect(container.textContent).not.toContain('Enable 2FA');
  });

  it('shows a retryable error, never an endless spinner, when the settings read fails', () => {
    mocks.mutate.mockClear();
    mocks.isError = true;
    mocks.error = new Error('security preferences read failed');
    mocks.settingsOverride = null;
    try {
      const { getByText, queryByRole } = wrap(<SecuritySettingsPage />);
      expect(getByText('Security settings unavailable')).toBeInTheDocument();
      expect(queryByRole('progressbar')).toBeNull();
      expect(mocks.mutate).not.toHaveBeenCalled();
    } finally {
      mocks.isError = false;
      mocks.error = null;
      mocks.settingsOverride = undefined;
    }
  });
});
