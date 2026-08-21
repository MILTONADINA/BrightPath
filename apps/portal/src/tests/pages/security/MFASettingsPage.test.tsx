import { beforeEach, describe, it, expect, vi } from 'vitest';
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

const mfaFixture = vi.hoisted(() => ({
  settings: null as null | { enabled: boolean; verified: boolean; method: string },
  isError: false,
  isSuccess: true,
  error: null as Error | null,
  refetch: vi.fn(),
  setupMFA: vi.fn(),
  enableMFA: vi.fn(),
  verifyMFA: vi.fn(),
  disableMFA: vi.fn(),
}));

vi.mock('@/hooks/useMFASettings', () => ({
  useMFASettings: () => ({
    settings: mfaFixture.settings,
    isLoading: false,
    isError: mfaFixture.isError,
    isSuccess: mfaFixture.isSuccess,
    error: mfaFixture.error,
    refetch: mfaFixture.refetch,
    setupMFA: mfaFixture.setupMFA,
    enableMFA: mfaFixture.enableMFA,
    disableMFA: mfaFixture.disableMFA,
    verifyMFA: mfaFixture.verifyMFA,
    isVerifying: false,
    isDisabling: false,
  })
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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, sx: _sx, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

import MFASettingsPage from '@/pages/security/MFASettingsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MFASettingsPage', () => {
  beforeEach(() => {
    mfaFixture.settings = null;
    mfaFixture.isError = false;
    mfaFixture.isSuccess = true;
    mfaFixture.error = null;
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<MFASettingsPage />);
    expect(container).toBeTruthy();
  });

  it('lets a user with an existing verified factor prove the current session', () => {
    mfaFixture.settings = { enabled: true, verified: true, method: 'totp' };
    const { getByLabelText, getByRole } = wrap(<MFASettingsPage />);

    fireEvent.change(getByLabelText('session-authenticator-code'), { target: { value: '123456' } });
    fireEvent.click(getByRole('button', { name: 'Verify current session' }));

    expect(mfaFixture.verifyMFA).toHaveBeenCalledTimes(1);
    expect(mfaFixture.verifyMFA).toHaveBeenCalledWith('123456');
  });

  it('does not offer a session challenge when MFA is disabled', () => {
    mfaFixture.settings = { enabled: false, verified: false, method: 'totp' };
    const { queryByLabelText } = wrap(<MFASettingsPage />);

    expect(queryByLabelText('session-authenticator-code')).toBeNull();
  });

  it('renders an unavailable state and no mutations when status fails', () => {
    mfaFixture.isError = true;
    mfaFixture.isSuccess = false;
    mfaFixture.error = new Error('status-tagged-outage');
    wrap(<MFASettingsPage />);

    expect(screen.getByText('MFA status unavailable')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Setup TOTP' })).toBeNull();
    expect(screen.queryByText('Unprotected')).toBeNull();
  });

  it('shows the server-reported active method and prevents secret rotation', () => {
    mfaFixture.settings = { enabled: true, verified: true, method: 'totp' };
    wrap(<MFASettingsPage />);

    const active = screen.getByRole('button', { name: 'Currently Active' });
    expect(active).toBeDisabled();
    expect(screen.getAllByText('totp').length).toBeGreaterThan(0);
  });

  it('offers only the implemented TOTP enrollment and preserves that path', () => {
    mfaFixture.settings = { enabled: false, verified: false, method: 'totp' };
    wrap(<MFASettingsPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Setup TOTP' }));
    expect(mfaFixture.setupMFA).toHaveBeenCalledWith(
      { method: 'totp' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
    expect(screen.queryByRole('button', { name: 'Setup SMS' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Setup Email' })).toBeNull();
  });

  it('proves the current session before using the self-disable mutation', () => {
    mfaFixture.settings = { enabled: true, verified: true, method: 'totp' };
    mfaFixture.verifyMFA.mockImplementationOnce((_proof, options) => options.onSuccess());
    mfaFixture.disableMFA.mockImplementationOnce((_variables, options) => options.onSuccess());
    wrap(<MFASettingsPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Disable MFA' }));
    fireEvent.change(screen.getByLabelText('disable-mfa-code'), {
      target: { value: 'backup-tagged-code' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify and disable' }));

    expect(mfaFixture.verifyMFA).toHaveBeenCalledWith(
      'backup-tagged-code',
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
    expect(mfaFixture.disableMFA).toHaveBeenCalledWith(
      undefined,
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });
});
