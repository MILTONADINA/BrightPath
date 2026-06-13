import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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
  beforeEach(() => {
    setupMFA.mockReset();
    verifyMFA.mockReset();
    removeMFA.mockReset();
    mfaMethods = [];
  });

  it('renders without crashing', () => {
    const { container } = wrap(<TwoFactorSetup />);
    expect(container).toBeTruthy();
  });

  it('shows the Disabled badge and an Enable button when no verified TOTP method exists', () => {
    wrap(<TwoFactorSetup />);
    expect(screen.getByText('Disabled')).toBeTruthy();
    expect(screen.getByText('Enable 2FA')).toBeTruthy();
  });

  it('clicking Enable 2FA drives the working setupMFA TOTP flow (not the dead /security/2fa/enable route)', () => {
    wrap(<TwoFactorSetup />);
    fireEvent.click(screen.getByText('Enable 2FA'));
    expect(setupMFA).toHaveBeenCalledTimes(1);
    expect(setupMFA.mock.calls[0][0]).toEqual({ method: 'totp' });
  });

  it('verifies a 6-digit code via the working verifyMFA flow once a method is pending', () => {
    setupMFA.mockImplementation((_vars, opts) => {
      opts?.onSuccess?.({ id: 'm1', method: 'totp', is_verified: false, secret: 'JBSWY3DP' });
    });
    wrap(<TwoFactorSetup />);
    fireEvent.click(screen.getByText('Enable 2FA'));
    // Secret surfaced for the authenticator app
    expect(screen.getByText('JBSWY3DP')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Enter 6-digit code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByText('Verify & Activate'));
    expect(verifyMFA).toHaveBeenCalledTimes(1);
    expect(verifyMFA.mock.calls[0][0]).toEqual({ id: 'm1', code: '123456' });
  });

  it('shows Enabled and lets the user disable when a verified TOTP method exists', () => {
    mfaMethods = [{ id: 'm9', method: 'totp', is_verified: true }];
    wrap(<TwoFactorSetup />);
    expect(screen.getByText('Enabled')).toBeTruthy();
    fireEvent.click(screen.getByText('Disable 2FA'));
    expect(removeMFA).toHaveBeenCalledWith('m9');
  });
});
