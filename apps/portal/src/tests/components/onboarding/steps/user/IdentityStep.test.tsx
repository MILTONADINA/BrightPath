import { afterEach, describe, it, expect, vi, beforeEach } from 'vitest';
import { mockProviderMfa, startAuthenticator, verifyAuthenticator } from '../../../../helpers/provider-mfa';
import { bffMfaTransport } from '@/components/auth-ceremonies/mfa/mfa-transport';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    user: { id: 'u1', email: 'test@example.com' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/auth/passkey', () => ({
  registerPasskey: vi.fn().mockResolvedValue({ success: true }),
  isWebAuthnSupported: vi.fn().mockReturnValue(true),
}));

const updateUserMock = vi.fn().mockResolvedValue({ data: { user: {} }, error: null });
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { auth: { updateUser: (...args: unknown[]) => updateUserMock(...args) } },
}));

const setupMFAAsyncMock = vi.fn().mockResolvedValue({
  id: 'mfa-1',
  method: 'totp',
  secret: 'SECRET',
  qrCode: 'data:image/png;base64,qr',
  backupCodes: ['recovery-code-a'],
});
const verifyMFAAsyncMock = vi.fn().mockResolvedValue(undefined);
const removeMFAAsyncMock = vi.fn().mockResolvedValue(undefined);
vi.mock('@/hooks/useMFA', () => ({
  useMFA: () => ({
    setupMFAAsync: setupMFAAsyncMock,
    verifyMFAAsync: verifyMFAAsyncMock,
    removeMFAAsync: removeMFAAsyncMock,
    isVerifying: false,
    isRemoving: false,
  }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="card-content" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="card-header" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <h2 data-testid="card-title" {...props}>
      {children}
    </h2>
  ),
  CardDescription: ({ children, ...props }: any) => (
    <p data-testid="card-description" {...props}>
      {children}
    </p>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, 'aria-label': ariaLabel, ...props }: any) => (
    <button
      data-testid="button"
      onClick={onClick}
      disabled={disabled}
      type={type}
      aria-label={ariaLabel}
      {...props}
    >
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: React.forwardRef(({ id, type, ...props }: any, ref: any) => (
    <input ref={ref} data-testid={`input-${id || 'field'}`} id={id} type={type} {...props} />
  )),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => (
    <label data-testid="label" htmlFor={htmlFor} {...props}>
      {children}
    </label>
  ),
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ id, checked, onCheckedChange, ...props }: any) => (
    <input
      type="checkbox"
      data-testid={`switch-${id || 'field'}`}
      id={id}
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value }: any) => (
    <div data-testid="tabs" data-value={value}>
      {children}
    </div>
  ),
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => (
    <button data-testid={`tab-${value}`}>{children}</button>
  ),
  TabsContent: ({ children, value }: any) => (
    <div data-testid={`tab-content-${value}`}>{children}</div>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => (
    <div data-testid="alert" {...props}>
      {children}
    </div>
  ),
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

import { IdentityStep } from '@/components/onboarding/steps/user/IdentityStep';
import { identityPasswordSchema } from '@/components/onboarding/steps/user/identity-password-schema';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const defaultProps = {
  onNext: vi.fn(),
  correlationId: 'corr-test-123',
  stepNumber: 3,
  totalSteps: 6,
};

describe('IdentityStep', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  beforeEach(() => {
    vi.clearAllMocks();
    mockProviderMfa();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<IdentityStep {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Secure Your Account title', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Secure Your Account')).toBeTruthy();
  });

  it('shows card description about password and MFA', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Your password is set from the secure link we emailed you. To change it later, use "Forgot password" on the sign-in page.')).toBeInTheDocument();
  });

  it('does not offer a browser password or passkey tab', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('does not offer the retired Password tab', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.queryByRole('tab', { name: 'Password' })).toBeNull();
  });

  it('does not offer a disabled Passkey ceremony', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.queryByRole('tab', { name: 'Passkey' })).toBeNull();
  });

  it('does not mount the retired password form', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.queryByTestId('tab-content-password')).toBeNull();
    expect(screen.queryByLabelText(/^Password/)).toBeNull();
  });

  it('does not mount passkey content', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.queryByTestId('tab-content-passkey')).toBeNull();
  });

  it('does not collect a password in the browser', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.queryByLabelText(/^Password/)).toBeNull();
  });

  it('does not collect password confirmation in the browser', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.queryByLabelText(/^Confirm Password/)).toBeNull();
  });

  it('renders MFA switch', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByRole('switch', { name: 'Multi-factor authentication (authenticator app)' })).not.toBeChecked();
  });

  it('shows Multi-Factor Authentication label', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Multi-factor authentication (authenticator app)')).toBeInTheDocument();
  });

  it('offers Continue without implying it writes a password', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
  });

  it('shows alert about password requirements', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Your password is set from the secure link we emailed you.');
  });

  it('does not offer a passkey registration action', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.queryByRole('button', { name: 'Set Up Passkey' })).toBeNull();
  });

  it('directs password changes to the mediated recovery ceremony', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByRole('alert')).toHaveTextContent('To change it later, use "Forgot password" on the sign-in page.');
  });

  it('continues without a browser provider password write or legacy MFA setup', () => {
    const onNext = vi.fn();
    wrap(<IdentityStep {...defaultProps} onNext={onNext} />);

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(updateUserMock).not.toHaveBeenCalled();
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(setupMFAAsyncMock).not.toHaveBeenCalled();
  });

  it('requires both provider authenticators to be verified before advancing without backup codes', async () => {
    const onNext = vi.fn();
    wrap(<IdentityStep {...defaultProps} onNext={onNext} />);

    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('0 of 2 authenticators set up')).toBeInTheDocument();
    expect(onNext).not.toHaveBeenCalled();
    expect(screen.queryByText('recovery-code-a')).toBeNull();
    await verifyAuthenticator('Work phone');
    expect(onNext).not.toHaveBeenCalled();
    await verifyAuthenticator('Backup phone');
    expect(bffMfaTransport.challenge).toHaveBeenNthCalledWith(1, 'factor-1', '123456', expect.any(String));
    expect(bffMfaTransport.challenge).toHaveBeenNthCalledWith(2, 'factor-2', '123456', expect.any(String));
    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
  });

  it('does not advance when the provider rejects authenticator verification', async () => {
    vi.mocked(bffMfaTransport.challenge).mockRejectedValueOnce(new Error('rejected'));
    const onNext = vi.fn();
    wrap(<IdentityStep {...defaultProps} onNext={onNext} />);

    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    const input = await startAuthenticator();
    fireEvent.change(input, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify code' }));
    await waitFor(() => expect(bffMfaTransport.challenge).toHaveBeenCalledTimes(1));
    expect(screen.getByText('0 of 2 authenticators set up')).toBeInTheDocument();
    expect(onNext).not.toHaveBeenCalled();
  });

  it('binds onboarding to the shared special-character requirement', () => {
    expect(
      identityPasswordSchema.safeParse({
        password: 'StrongPass123',
        confirmPassword: 'StrongPass123',
        enableMFA: false,
      }).success
    ).toBe(false);
    expect(
      identityPasswordSchema.safeParse({
        password: 'StrongPass123!',
        confirmPassword: 'StrongPass123!',
        enableMFA: false,
      }).success
    ).toBe(true);
  });
});
