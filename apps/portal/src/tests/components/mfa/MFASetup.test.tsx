import { describe, it, expect, vi } from 'vitest';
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
  Button: ({ children, disabled, onClick, variant, size }: any) => (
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
  DialogTrigger: ({ children, asChild }: any) => <div data-testid="dialog-trigger">{children}</div>,
}));

import { MFASetup } from '@/components/mfa/MFASetup';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('MFASetup', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<MFASetup />);
    expect(container).toBeTruthy();
  });

  it('renders MFA title', () => {
    wrap(<MFASetup />);
    expect(screen.getByText('Multi-Factor Authentication')).toBeTruthy();
  });

  it('renders description text', () => {
    wrap(<MFASetup />);
    expect(screen.getByText(/extra layer of security/i)).toBeTruthy();
  });

  it('renders Add New Method section', () => {
    wrap(<MFASetup />);
    expect(screen.getByText('Add New Method')).toBeTruthy();
  });

  it('renders Authenticator App button', () => {
    wrap(<MFASetup />);
    expect(screen.getByText('Authenticator App')).toBeTruthy();
  });

  it('renders SMS button', () => {
    wrap(<MFASetup />);
    expect(screen.getByText('SMS')).toBeTruthy();
  });

  it('renders Email button', () => {
    wrap(<MFASetup />);
    expect(screen.getByText('Email')).toBeTruthy();
  });

  it('renders totp dialog trigger', () => {
    wrap(<MFASetup />);
    const triggers = screen.getAllByTestId('dialog-trigger');
    expect(triggers.length).toBeGreaterThan(0);
  });

  it('does not show Active Methods when methods array is empty', () => {
    wrap(<MFASetup />);
    expect(screen.queryByText('Active Methods')).toBeNull();
  });

  it('renders authenticator app description', () => {
    wrap(<MFASetup />);
    expect(screen.getByText(/Google Authenticator or similar/i)).toBeTruthy();
  });

  it('renders SMS description', () => {
    wrap(<MFASetup />);
    expect(screen.getByText(/text message/i)).toBeTruthy();
  });

  it('renders email description for MFA', () => {
    wrap(<MFASetup />);
    expect(screen.getByText(/Receive codes via email/i)).toBeTruthy();
  });

  it('verify code inputs have maxLength 6', () => {
    wrap(<MFASetup />);
    // All three dialogs render their inputs (one per method)
    const codeInputs = screen.getAllByTestId('input-code');
    codeInputs.forEach((input) => {
      expect((input as HTMLInputElement).maxLength).toBe(6);
    });
  });

  it('three method dialogs render', () => {
    wrap(<MFASetup />);
    const dialogs = screen.getAllByTestId('dialog');
    expect(dialogs.length).toBe(3);
  });

  it('renders card container', () => {
    wrap(<MFASetup />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('no longer renders the hardcoded "QR Code" placeholder text', () => {
    wrap(<MFASetup />);
    expect(screen.queryByText('QR Code')).toBeNull();
  });

  it('renders the server-minted QR image and manual secret after setup', () => {
    wrap(<MFASetup />);
    // Click the Authenticator App setup button -> handleSetup('totp') -> onSuccess
    fireEvent.click(screen.getByText('Authenticator App'));
    const img = screen.getByAltText('MFA QR code') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('data:image/png;base64,QRDATA');
    // Manual-entry fallback secret is shown for authenticator apps
    expect(screen.getByText('JBSWY3DPEHPK3PXP')).toBeTruthy();
  });
});
