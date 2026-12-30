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

  it('with no factor status shows the replacement ceremony heading, its three steps and an operator-reset route', () => {
    wrap(<MFASettingsPage />);
    expect(screen.getByRole('heading', { name: 'Two-step sign-in' })).toBeTruthy();
    expect(screen.getByText('Add authenticator')).toBeTruthy();
    expect(screen.getByText('Enter code')).toBeTruthy();
    expect(screen.getByText('Done')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Ask your school administrator for an operator-assisted reset.');
    expect(screen.getByRole('button', { name: 'Start replacement' })).toBeDisabled();
  });

  it('does not reuse retired factor status as a current-session proof', () => {
    mfaFixture.settings = { enabled: true, verified: true, method: 'totp' };
    wrap(<MFASettingsPage />);
    expect(screen.queryByLabelText('session-authenticator-code')).toBeNull();
    expect(screen.getByRole('button', { name: 'Start replacement' })).toBeDisabled();
    expect(mfaFixture.verifyMFA).not.toHaveBeenCalled();
  });

  it('does not offer a session challenge when MFA is disabled', () => {
    mfaFixture.settings = { enabled: false, verified: false, method: 'totp' };
    const { queryByLabelText } = wrap(<MFASettingsPage />);

    expect(queryByLabelText('session-authenticator-code')).toBeNull();
  });

  it('keeps replacement non-actionable without an authoritative factor reference', () => {
    mfaFixture.isError = true;
    mfaFixture.isSuccess = false;
    mfaFixture.error = new Error('status-tagged-outage');
    wrap(<MFASettingsPage />);

    expect(screen.getByRole('button', { name: 'Start replacement' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Setup TOTP' })).toBeNull();
    expect(screen.queryByText('Unprotected')).toBeNull();
  });

  it('never treats legacy status as authority to rotate a secret', () => {
    mfaFixture.settings = { enabled: true, verified: true, method: 'totp' };
    wrap(<MFASettingsPage />);

    const active = screen.getByRole('button', { name: 'Start replacement' });
    expect(active).toBeDisabled();
    expect(screen.queryByText('totp')).toBeNull();
  });

  it('offers no legacy enrollment or weaker fallback on the replacement page', () => {
    mfaFixture.settings = { enabled: false, verified: false, method: 'totp' };
    wrap(<MFASettingsPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Start replacement' }));
    expect(mfaFixture.setupMFA).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Setup SMS' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Setup Email' })).toBeNull();
  });

  it('does not expose the retired backup-code self-disable path', () => {
    mfaFixture.settings = { enabled: true, verified: true, method: 'totp' };
    mfaFixture.verifyMFA.mockImplementationOnce((_proof, options) => options.onSuccess());
    mfaFixture.disableMFA.mockImplementationOnce((_variables, options) => options.onSuccess());
    wrap(<MFASettingsPage />);

    expect(screen.queryByRole('button', { name: 'Disable MFA' })).toBeNull();
    expect(screen.queryByLabelText('disable-mfa-code')).toBeNull();
    expect(screen.getByRole('button', { name: 'Start replacement' })).toBeDisabled();
    expect(mfaFixture.verifyMFA).not.toHaveBeenCalled();
    expect(mfaFixture.disableMFA).not.toHaveBeenCalled();
  });
});
