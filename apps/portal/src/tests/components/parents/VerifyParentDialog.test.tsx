import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'parent' }], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && /^[A-Z]/.test(key)
      ? (props: any) => <svg data-testid={`icon-${key}`} {...props} />
      : val;
  }
  return mocked;
});

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

const mockGetCurrentParentUser = vi.fn().mockResolvedValue({ id: 'parent-user-1' });
const mockCreateOtpCode = vi.fn().mockResolvedValue({ success: true });
const mockVerifyOtpCode = vi.fn().mockResolvedValue({ success: true });
const mockCreateParentVerification = vi.fn().mockResolvedValue({ success: true });

vi.mock('@/lib/api/parent-verification', () => ({
  getCurrentParentUser: () => mockGetCurrentParentUser(),
  createOtpCode: (...args: any[]) => mockCreateOtpCode(...args),
  verifyOtpCode: (...args: any[]) => mockVerifyOtpCode(...args),
  createParentVerification: (...args: any[]) => mockCreateParentVerification(...args),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-description">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...p }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} data-variant={variant} {...p}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, onChange, value, type, placeholder, maxLength, ...p }: any) => (
    <input
      data-testid={`input-${type || 'text'}`}
      id={id}
      type={type}
      placeholder={placeholder}
      maxLength={maxLength}
      onChange={onChange}
      value={value}
      {...p}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

import { VerifyParentDialog } from '@/components/parents/VerifyParentDialog';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  onVerified: vi.fn(),
  studentId: 'student-1',
};

describe('VerifyParentDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentParentUser.mockResolvedValue({ id: 'parent-user-1' });
    mockCreateOtpCode.mockResolvedValue({ success: true });
    mockVerifyOtpCode.mockResolvedValue({ success: true });
    mockCreateParentVerification.mockResolvedValue({ success: true });
  });

  it('renders nothing when open=false', () => {
    render(wrap(<VerifyParentDialog {...defaultProps} open={false} />));
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    render(wrap(<VerifyParentDialog {...defaultProps} />));
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Parent Verification Required title', () => {
    render(wrap(<VerifyParentDialog {...defaultProps} />));
    expect(screen.getByText('Parent Verification Required')).toBeTruthy();
  });

  it('shows security verification description', () => {
    render(wrap(<VerifyParentDialog {...defaultProps} />));
    expect(screen.getByText(/verify your identity/i)).toBeTruthy();
  });

  it('shows Phone and Email method buttons on request step', () => {
    render(wrap(<VerifyParentDialog {...defaultProps} />));
    expect(screen.getByText('Phone')).toBeTruthy();
    expect(screen.getByText('Email')).toBeTruthy();
  });

  it('shows Phone Number label by default', () => {
    render(wrap(<VerifyParentDialog {...defaultProps} />));
    expect(screen.getByText('Phone Number')).toBeTruthy();
  });

  it('shows tel input for phone method', () => {
    render(wrap(<VerifyParentDialog {...defaultProps} />));
    expect(screen.getByTestId('input-tel')).toBeTruthy();
  });

  it('switches to email method on Email button click', () => {
    render(wrap(<VerifyParentDialog {...defaultProps} />));
    fireEvent.click(screen.getByText('Email'));
    expect(screen.getByText('Email Address')).toBeTruthy();
    expect(screen.getByTestId('input-email')).toBeTruthy();
  });

  it('shows Send Verification Code button on request step', () => {
    render(wrap(<VerifyParentDialog {...defaultProps} />));
    expect(screen.getByText('Send Verification Code')).toBeTruthy();
  });

  it('shows toast error when contact is empty on send', async () => {
    render(wrap(<VerifyParentDialog {...defaultProps} />));
    fireEvent.click(screen.getByText('Send Verification Code'));
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({
        title: 'Contact Required',
        variant: 'destructive',
      }))
    );
  });

  it('moves to verify step after OTP sent', async () => {
    render(wrap(<VerifyParentDialog {...defaultProps} />));
    const input = screen.getByTestId('input-tel');
    fireEvent.change(input, { target: { value: '+254712345678' } });
    fireEvent.click(screen.getByText('Send Verification Code'));
    await waitFor(() => expect(screen.getByText('Enter 6-Digit Code')).toBeTruthy());
    expect(mockCreateParentVerification).toHaveBeenCalledWith(
      'parent-user-1',
      'student-1',
      'phone',
    );
    expect(mockCreateOtpCode).toHaveBeenCalledWith(
      'parent-user-1',
      'student-1',
      'phone',
    );
    expect(mockCreateParentVerification.mock.invocationCallOrder[0]).toBeLessThan(
      mockCreateOtpCode.mock.invocationCallOrder[0],
    );
  });

  it('shows Back button on verify step', async () => {
    render(wrap(<VerifyParentDialog {...defaultProps} />));
    const input = screen.getByTestId('input-tel');
    fireEvent.change(input, { target: { value: '+254712345678' } });
    fireEvent.click(screen.getByText('Send Verification Code'));
    await waitFor(() => expect(screen.getByText('Back')).toBeTruthy());
  });

  it('goes back to request step on Back click', async () => {
    render(wrap(<VerifyParentDialog {...defaultProps} />));
    const input = screen.getByTestId('input-tel');
    fireEvent.change(input, { target: { value: '+254712345678' } });
    fireEvent.click(screen.getByText('Send Verification Code'));
    await waitFor(() => expect(screen.getByText('Back')).toBeTruthy());
    fireEvent.click(screen.getByText('Back'));
    expect(screen.getByText('Send Verification Code')).toBeTruthy();
  });

  it('shows error toast when OTP is not 6 digits', async () => {
    render(wrap(<VerifyParentDialog {...defaultProps} />));
    const input = screen.getByTestId('input-tel');
    fireEvent.change(input, { target: { value: '+254712345678' } });
    fireEvent.click(screen.getByText('Send Verification Code'));
    await waitFor(() => expect(screen.getByText('Enter 6-Digit Code')).toBeTruthy());
    const otpInput = screen.getByTestId('input-text');
    fireEvent.change(otpInput, { target: { value: '123' } });
    fireEvent.click(screen.getByText('Verify'));
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({
        title: 'Invalid OTP',
        variant: 'destructive',
      }))
    );
  });

  it('calls onVerified after successful verification', async () => {
    const onVerified = vi.fn();
    const onOpenChange = vi.fn();
    render(wrap(<VerifyParentDialog {...defaultProps} onVerified={onVerified} onOpenChange={onOpenChange} />));
    const input = screen.getByTestId('input-tel');
    fireEvent.change(input, { target: { value: '+254712345678' } });
    fireEvent.click(screen.getByText('Send Verification Code'));
    await waitFor(() => expect(screen.getByText('Enter 6-Digit Code')).toBeTruthy());
    const otpInput = screen.getByTestId('input-text');
    fireEvent.change(otpInput, { target: { value: '123456' } });
    fireEvent.click(screen.getByText('Verify'));
    await waitFor(() => {
      expect(mockVerifyOtpCode).toHaveBeenCalledWith(
        'parent-user-1',
        'student-1',
        '123456',
      );
      expect(onVerified).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
    expect(mockCreateParentVerification).toHaveBeenCalledTimes(1);
  });
});
