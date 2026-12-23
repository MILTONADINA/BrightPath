import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const otp = vi.hoisted(() => ({ sendOTP: vi.fn(), verifyOTP: vi.fn() }));
vi.mock('@/lib/auth/otpService', () => ({
  otpService: otp
}));

vi.mock('@/lib/services/authService', () => ({
  signUpWithPhone: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children, ...props }: any) => <div data-testid="form" {...props}>{children}</div>,
  FormControl: ({ children, ...props }: any) => <div data-testid="formcontrol" {...props}>{children}</div>,
  FormField: ({ children, ...props }: any) => <div data-testid="formfield" {...props}>{children}</div>,
  FormItem: ({ children, ...props }: any) => <div data-testid="formitem" {...props}>{children}</div>,
  FormLabel: ({ children, ...props }: any) => <div data-testid="formlabel" {...props}>{children}</div>,
  FormMessage: ({ children, ...props }: any) => <div data-testid="formmessage" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input-otp', () => ({
  InputOTP: ({ children, ...props }: any) => <div data-testid="inputotp" {...props}>{children}</div>,
  InputOTPGroup: ({ children, ...props }: any) => <div data-testid="inputotpgroup" {...props}>{children}</div>,
  InputOTPSlot: ({ children, ...props }: any) => <div data-testid="inputotpslot" {...props}>{children}</div>
}));

import { PhoneOTPSignup } from '@/components/auth/PhoneOTPSignup';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PhoneOTPSignup', () => {
  it('starts on the phone step and sends no OTP when the required name and phone are empty', async () => {
    const { getByText, container } = wrap(<PhoneOTPSignup />);
    expect(getByText('Create Account')).toBeTruthy();
    expect(getByText('Sign up with your phone number')).toBeTruthy();
    expect(getByText('Send Verification Code')).toBeTruthy();
    const form = container.querySelector('form');
    expect(form).not.toBeNull();
    await act(async () => {
      fireEvent.submit(form!);
    });
    expect(otp.sendOTP).not.toHaveBeenCalled();
    expect(getByText('Create Account')).toBeTruthy();
  });

  // Regression guard for audit MED (crypto-secrets): the placeholder Supabase
  // auth credential created during phone-only signup must come from a CSPRNG
  // (crypto.randomUUID), never from the predictable, non-cryptographic
  // Math.random(). The mocked UI primitives can't drive the full OTP flow, so
  // we assert the credential-generation source statically.
  it('derives the placeholder credential from crypto.randomUUID, not Math.random', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../../components/auth/PhoneOTPSignup.tsx'),
      'utf8',
    );
    const passwordLine = src
      .split('\n')
      .find((l) => /const\s+password\s*=/.test(l));
    expect(passwordLine).toBeTruthy();
    expect(passwordLine).toContain('crypto.randomUUID()');
    expect(passwordLine).not.toContain('Math.random');
  });
});
