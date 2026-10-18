import { describe, it, expect, vi, beforeEach } from 'vitest';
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
  Tabs: ({ children, value, onValueChange }: any) => (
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
  beforeEach(() => {
    vi.clearAllMocks();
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
    expect(screen.getByText(/Set up your password/)).toBeTruthy();
  });

  it('renders tabs component with Password and Passkey tabs', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByTestId('tabs')).toBeTruthy();
  });

  it('renders Password tab trigger', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByTestId('tab-password')).toBeTruthy();
  });

  it('renders Passkey tab trigger', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByTestId('tab-passkey')).toBeTruthy();
  });

  it('shows Password tab content', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByTestId('tab-content-password')).toBeTruthy();
  });

  it('shows Passkey tab content', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByTestId('tab-content-passkey')).toBeTruthy();
  });

  it('renders Password label', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Password *')).toBeTruthy();
  });

  it('renders Confirm Password label', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Confirm Password *')).toBeTruthy();
  });

  it('renders MFA switch', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByTestId('switch-mfa')).toBeTruthy();
  });

  it('shows Multi-Factor Authentication label', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Multi-Factor Authentication')).toBeTruthy();
  });

  it('shows Set Password & Continue button', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Set Password & Continue')).toBeTruthy();
  });

  it('shows alert about password requirements', () => {
    wrap(<IdentityStep {...defaultProps} />);
    const alerts = screen.getAllByTestId('alert');
    expect(alerts.length).toBeGreaterThan(0);
  });

  it('shows Set Up Passkey button in passkey tab content', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Set Up Passkey')).toBeTruthy();
  });

  it('shows the 12-character requirement (matches the zod schema)', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText(/at least 12 characters/)).toBeTruthy();
  });

  it('rotates the password via supabase.auth.updateUser and advances on valid submit', async () => {
    const onNext = vi.fn();
    wrap(<IdentityStep {...defaultProps} onNext={onNext} />);

    const pw = screen.getByTestId('input-password') as HTMLInputElement;
    const confirm = screen.getByTestId('input-confirmPassword') as HTMLInputElement;
    fireEvent.input(pw, { target: { value: 'StrongPass123!' } });
    fireEvent.input(confirm, { target: { value: 'StrongPass123!' } });
    fireEvent.click(screen.getByText('Set Password & Continue'));

    await waitFor(() =>
      expect(updateUserMock).toHaveBeenCalledWith({ password: 'StrongPass123!' })
    );
    await waitFor(() => expect(onNext).toHaveBeenCalled());
    expect(setupMFAAsyncMock).not.toHaveBeenCalled();
  });

  it('requires recovery-code display and authenticator verification before advancing', async () => {
    const onNext = vi.fn();
    wrap(<IdentityStep {...defaultProps} onNext={onNext} />);

    fireEvent.input(screen.getByTestId('input-password'), { target: { value: 'StrongPass123!' } });
    fireEvent.input(screen.getByTestId('input-confirmPassword'), {
      target: { value: 'StrongPass123!' },
    });
    fireEvent.click(screen.getByTestId('switch-mfa'));
    fireEvent.click(screen.getByText('Set Password & Continue'));

    await waitFor(() => expect(setupMFAAsyncMock).toHaveBeenCalledWith({ method: 'totp' }));
    expect(onNext).not.toHaveBeenCalled();
    expect(await screen.findByText('Finish multi-factor authentication')).toBeTruthy();
    expect(screen.getByText('recovery-code-a')).toBeTruthy();
    fireEvent.change(screen.getByTestId('input-mfa-verification-code'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByText('Verify & Continue'));
    await waitFor(() =>
      expect(verifyMFAAsyncMock).toHaveBeenCalledWith({
        id: 'mfa-1',
        code: '123456',
      })
    );
    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
  });

  it('does not advance when password rotation fails', async () => {
    updateUserMock.mockResolvedValueOnce({
      data: { user: null },
      error: new Error('weak password'),
    });
    const onNext = vi.fn();
    wrap(<IdentityStep {...defaultProps} onNext={onNext} />);

    fireEvent.input(screen.getByTestId('input-password'), { target: { value: 'StrongPass123!' } });
    fireEvent.input(screen.getByTestId('input-confirmPassword'), {
      target: { value: 'StrongPass123!' },
    });
    fireEvent.click(screen.getByText('Set Password & Continue'));

    await waitFor(() => expect(updateUserMock).toHaveBeenCalled());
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
