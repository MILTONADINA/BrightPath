import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';
import { StepUpVerification } from '@/components/guards/StepUpVerification';

const mocks = vi.hoisted(() => ({
  isPhoneVerified: vi.fn<(userId: string) => Promise<boolean>>(),
  sendOTP: vi.fn<(phone: string) => Promise<{ success: boolean; verificationId?: string; error?: string }>>(),
  verifyOTP: vi.fn<(id: string, code: string) => Promise<{ success: boolean; error?: string }>>(),
  toast: vi.fn(),
  // useAuth returns referentially stable objects in the app; a fresh object per
  // render would re-run the component's verification-status effect forever.
  user: { id: 'u1' },
  profile: { id: 'u1', phone: '+254700000000' as string | null, tenant_id: 't1', full_name: 'Test User' },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: mocks.user, profile: mocks.profile, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/lib/auth/otpService', () => ({
  otpService: {
    isPhoneVerified: mocks.isPhoneVerified,
    sendOTP: mocks.sendOTP,
    verifyOTP: mocks.verifyOTP,
  },
}));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mocks.toast }) }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: ReactNode; open: boolean }) =>
    open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children: ReactNode }) => <p>{children}</p>,
}));

vi.mock('@/components/ui/input-otp', () => ({
  InputOTP: ({ value, onChange, maxLength }: { value: string; onChange: (v: string) => void; maxLength: number }) => (
    <input aria-label="One-time code" value={value} onChange={(e) => onChange(e.target.value)} maxLength={maxLength} />
  ),
  InputOTPGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  InputOTPSlot: () => null,
}));

function renderStepUp(props: Partial<{ open: boolean; action: string }> = {}) {
  const onVerified = vi.fn();
  const onCancel = vi.fn();
  render(
    <StepUpVerification
      action={props.action ?? 'delete record'}
      onVerified={onVerified}
      onCancel={onCancel}
      open={props.open ?? true}
    />,
  );
  return { onVerified, onCancel };
}

async function reachVerifyStep() {
  fireEvent.click(await screen.findByRole('button', { name: /send verification code/i }));
  return screen.findByRole('textbox', { name: 'One-time code' });
}

describe('StepUpVerification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.profile.phone = '+254700000000';
    mocks.isPhoneVerified.mockResolvedValue(false);
    mocks.sendOTP.mockResolvedValue({ success: true, verificationId: 'vid123' });
    mocks.verifyOTP.mockResolvedValue({ success: true });
  });

  it('renders nothing and checks nothing when open=false', () => {
    renderStepUp({ open: false });
    expect(screen.queryByTestId('dialog')).toBeNull();
    expect(mocks.isPhoneVerified).not.toHaveBeenCalled();
  });

  it('renders the dialog title and phone verification description when open=true', async () => {
    renderStepUp();
    expect(screen.getByRole('heading', { name: 'Verify Your Identity' })).toBeInTheDocument();
    expect(screen.getByText('This action requires phone verification for security')).toBeInTheDocument();
    await waitFor(() => expect(mocks.isPhoneVerified).toHaveBeenCalledWith('u1'));
  });

  it('proceeds immediately without sending a code when the phone is already verified', async () => {
    mocks.isPhoneVerified.mockResolvedValue(true);
    const { onVerified } = renderStepUp();
    await waitFor(() => expect(onVerified).toHaveBeenCalledTimes(1));
    expect(mocks.sendOTP).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /send verification code/i })).toBeNull();
  });

  it('calls onCancel, and nothing else, when Cancel button clicked in send step', async () => {
    const { onCancel, onVerified } = renderStepUp();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onVerified).not.toHaveBeenCalled();
    expect(mocks.sendOTP).not.toHaveBeenCalled();
  });

  it('renders with action prop text when in send step', async () => {
    renderStepUp({ action: 'export student data' });
    expect(await screen.findByText('export student data')).toBeInTheDocument();
    expect(screen.getByText(/you're about to:/i)).toBeInTheDocument();
  });

  it('sends the code to the profile phone and verifies the exact id and code before calling onVerified', async () => {
    const { onVerified } = renderStepUp();
    const input = await reachVerifyStep();
    expect(mocks.sendOTP).toHaveBeenCalledWith('+254700000000');
    const verify = screen.getByRole('button', { name: 'Verify' });
    expect(verify).toBeDisabled();
    fireEvent.change(input, { target: { value: '123456' } });
    expect(verify).toBeEnabled();
    fireEvent.click(verify);
    await waitFor(() => expect(onVerified).toHaveBeenCalledTimes(1));
    expect(mocks.verifyOTP).toHaveBeenCalledWith('vid123', '123456');
  });

  it('refuses: an invalid code never calls onVerified and shows the failure', async () => {
    mocks.verifyOTP.mockResolvedValue({ success: false, error: 'Invalid code' });
    const { onVerified } = renderStepUp();
    fireEvent.change(await reachVerifyStep(), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Verification failed', description: 'Invalid code', variant: 'destructive' }),
      ),
    );
    expect(onVerified).not.toHaveBeenCalled();
  });

  it('refuses to send a code when the profile has no phone number', async () => {
    mocks.profile.phone = null;
    renderStepUp();
    fireEvent.click(await screen.findByRole('button', { name: /send verification code/i }));
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Phone number required', variant: 'destructive' }),
    );
    expect(mocks.sendOTP).not.toHaveBeenCalled();
  });

  it('stays on the send step and reports an error when sending fails', async () => {
    mocks.sendOTP.mockResolvedValue({ success: false, error: 'provider down' });
    renderStepUp();
    fireEvent.click(await screen.findByRole('button', { name: /send verification code/i }));
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Error', variant: 'destructive' })),
    );
    expect(screen.queryByRole('textbox', { name: 'One-time code' })).toBeNull();
    expect(mocks.verifyOTP).not.toHaveBeenCalled();
  });
});
