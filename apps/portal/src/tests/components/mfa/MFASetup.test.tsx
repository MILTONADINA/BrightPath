import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { mockProviderMfa, startAuthenticator } from '../../helpers/provider-mfa';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

// setupMFA invokes its onSuccess with the server-minted enrollment payload
// (id + real otplib secret + data-URI qrCode), mirroring useMFA's mutation.
const setupSpy = vi.fn((_args: { method: string }, opts?: { onSuccess?: (d: unknown) => void }) => {
  opts?.onSuccess?.({
    id: 'mfa-1',
    user_id: 'u1',
    method: 'totp',
    secret: 'JBSWY3DPEHPK3PXP',
    qrCode: 'data:image/png;base64,QRDATA',
    is_verified: false,
    created_at: '2026-01-01T00:00:00Z',
  });
});

vi.mock('@/hooks/useMFA', () => ({
  useMFA: () => ({
    methods: [],
    setupMFA: setupSpy,
    verifyMFA: vi.fn(),
    removeMFA: vi.fn(),
    isSettingUp: false,
    isVerifying: false,
  }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, disabled, onClick, variant }: any) => (
    <button data-testid="button" disabled={disabled} onClick={onClick} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, placeholder, maxLength }: any) => (
    <input data-testid={`input-${id}`} id={id} value={value} onChange={onChange} placeholder={placeholder} maxLength={maxLength} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div data-testid="dialog">{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h3>{children}</h3>,
  DialogTrigger: ({ children }: any) => <div data-testid="dialog-trigger">{children}</div>,
}));

import { MFASetup } from '@/components/mfa/MFASetup';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('MFASetup', () => {
  beforeEach(() => { mockProviderMfa(); });
  afterEach(() => { vi.restoreAllMocks(); });
  it('renders without crashing', () => {
    const { container } = wrap(<MFASetup />);
    expect(container).toBeTruthy();
  });

  it('renders MFA title', () => {
    wrap(<MFASetup />);
    expect(screen.getByRole('heading', { name: 'Two-step sign-in' })).toBeInTheDocument();
  });

  it('renders description text', () => {
    wrap(<MFASetup />);
    expect(screen.getByText('Your role needs a second step to protect your school. Set up your authenticator app to continue.')).toBeInTheDocument();
  });

  it('renders the provider enrollment section', () => {
    wrap(<MFASetup />);
    expect(screen.getByLabelText(/Authenticator name/)).toBeRequired();
  });

  it('renders Authenticator App button', () => {
    wrap(<MFASetup />);
    expect(screen.getByRole('button', { name: 'Set up authenticator app' })).toBeDisabled();
  });

  it('never offers SMS enrollment', () => {
    wrap(<MFASetup />);
    expect(screen.queryByRole('button', { name: /SMS/i })).toBeNull();
  });

  it('never offers email enrollment', () => {
    wrap(<MFASetup />);
    expect(screen.queryByRole('button', { name: /Email/i })).toBeNull();
  });

  it('enrolls a named TOTP authenticator through the BFF', async () => {
    wrap(<MFASetup />);
    await startAuthenticator();
    const { bffMfaTransport } = await import('@/components/auth-ceremonies/mfa/mfa-transport');
    expect(bffMfaTransport.enroll).toHaveBeenCalledWith('Work phone', expect.any(String));
  });

  it('does not show Active Methods when methods array is empty', () => {
    wrap(<MFASetup />);
    expect(screen.queryByText('Active Methods')).toBeNull();
  });

  it('renders authenticator app description', () => {
    wrap(<MFASetup />);
    expect(screen.getByText('Set up two authenticator apps or devices. If you lose one, you can still sign in with the other.')).toBeInTheDocument();
  });

  it('explains that weaker text-message factors are not offered', () => {
    wrap(<MFASetup />);
    expect(screen.getByText('Only an authenticator app can be used. Text-message and email codes are not offered.')).toBeInTheDocument();
  });

  it('directs lost-factor recovery to the operator instead of email codes', () => {
    wrap(<MFASetup />);
    expect(screen.getByText("Use your second device or app. If you have lost both, contact your school's BrightPath operator to verify you out of band.")).toBeInTheDocument();
  });

  it('requires exactly six digits before enabling verification', async () => {
    wrap(<MFASetup />);
    const input = await startAuthenticator();
    fireEvent.change(input, { target: { value: '12345' } });
    expect(screen.getByRole('button', { name: 'Verify code' })).toBeDisabled();
    fireEvent.change(input, { target: { value: '123456' } });
    expect(screen.getByRole('button', { name: 'Verify code' })).toBeEnabled();
  });

  it('renders one inline enrollment surface instead of three method dialogs', () => {
    wrap(<MFASetup />);
    expect(screen.queryAllByRole('dialog')).toHaveLength(0);
    expect(screen.getAllByRole('button', { name: 'Set up authenticator app' })).toHaveLength(1);
  });

  it('renders card container', () => {
    wrap(<MFASetup />);
    expect(screen.getByRole('region', { name: 'Two-step sign-in' })).toBeInTheDocument();
  });

  it('no longer renders the hardcoded "QR Code" placeholder text', () => {
    wrap(<MFASetup />);
    expect(screen.queryByText('QR Code')).toBeNull();
  });

  it('renders the provider QR and manual secret after setup', async () => {
    wrap(<MFASetup />);
    await startAuthenticator();
    const expectedQr = await (await import('qrcode')).toDataURL(
      'otpauth://totp/BrightPath:test?secret=JBSWY3DPEHPK3PXP&issuer=BrightPath',
      { errorCorrectionLevel: 'M', margin: 1, width: 200 },
    );
    expect(await screen.findByRole('img', { name: 'QR code for adding BrightPath to your authenticator app' })).toHaveAttribute('src', expectedQr);
    expect(screen.getByRole('link', { name: 'Open in authenticator app on this device' })).toHaveAttribute('href', 'otpauth://totp/BrightPath:test?secret=JBSWY3DPEHPK3PXP&issuer=BrightPath');
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeInTheDocument();
  });
});
