import { afterEach, describe, it, expect, vi, beforeEach } from 'vitest';
import { mockProviderMfa, startAuthenticator, verifyAuthenticator } from '../../helpers/provider-mfa';
import { bffMfaTransport } from '@/components/auth-ceremonies/mfa/mfa-transport';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

// The component MUST drive enable/verify/disable through the working useMFA hook
// (hardened /security/mfa/:userId/* routes), not the dead /security/2fa/* path.
const setupMFA = vi.fn();
const verifyMFA = vi.fn();
const removeMFA = vi.fn();
let mfaMethods: Array<{ id: string; method: string; is_verified: boolean; secret?: string }> = [];

vi.mock('@/hooks/useMFA', () => ({
  useMFA: () => ({
    methods: mfaMethods,
    setupMFA,
    verifyMFA,
    removeMFA,
    isSettingUp: false,
    isVerifying: false,
    isRemoving: false,
    isLoading: false,
  }),
}));

import TwoFactorSetup from '@/pages/security/TwoFactorSetup';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TwoFactorSetup', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  beforeEach(() => {
    mockProviderMfa();
    setupMFA.mockReset();
    verifyMFA.mockReset();
    removeMFA.mockReset();
    mfaMethods = [];
  });

  it('titles the page Two-step sign-in and starts no provider call before the user acts', () => {
    wrap(<TwoFactorSetup />);
    expect(screen.getByRole('heading', { level: 1, name: 'Two-step sign-in' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Authenticator name/)).toBeInTheDocument();
    expect(bffMfaTransport.enroll).not.toHaveBeenCalled();
    expect(bffMfaTransport.verify).not.toHaveBeenCalled();
    expect(bffMfaTransport.remove).not.toHaveBeenCalled();
  });

  it('shows visit-scoped progress and a named authenticator setup action', () => {
    wrap(<TwoFactorSetup />);
    expect(screen.getByText('0 of 2 authenticators set up')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set up authenticator app' })).toBeDisabled();
  });

  it('sets up a provider-owned authenticator instead of invoking a retired legacy mutation', async () => {
    wrap(<TwoFactorSetup />);
    await startAuthenticator();
    expect(bffMfaTransport.enroll).toHaveBeenCalledTimes(1);
    expect(bffMfaTransport.enroll).toHaveBeenCalledWith('Work phone', expect.any(String));
    expect(setupMFA).not.toHaveBeenCalled();
  });

  it('verifies a six-digit code against the provider factor reference', async () => {
    wrap(<TwoFactorSetup />);
    const input = await startAuthenticator();
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify code' }));
    await screen.findByText('Work phone');
    expect(bffMfaTransport.verify).toHaveBeenCalledTimes(1);
    expect(bffMfaTransport.verify).toHaveBeenCalledWith('factor-1', '123456', expect.any(String));
  });

  it('removes only a provider-verified factor after explicit confirmation, never a retired method record', async () => {
    mfaMethods = [{ id: 'm9', method: 'totp', is_verified: true }];
    wrap(<TwoFactorSetup />);
    expect(screen.getByText('0 of 2 authenticators set up')).toBeInTheDocument();
    await verifyAuthenticator();
    expect(screen.getByText('1 of 2 authenticators set up')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Work phone' }));
    expect(removeMFA).not.toHaveBeenCalled();
    expect(bffMfaTransport.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove and sign out' }));
    await waitFor(() => expect(bffMfaTransport.remove).toHaveBeenCalledExactlyOnceWith('factor-1', expect.any(String)));
    await waitFor(() => expect(screen.queryByText('Work phone')).toBeNull());
  });
});
