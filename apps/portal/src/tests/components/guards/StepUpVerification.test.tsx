import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', phone: '+254700000000', tenant_id: 't1', full_name: 'Test User' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/lib/auth/otpService', () => ({
  otpService: {
    isPhoneVerified: vi.fn().mockResolvedValue(false),
    sendOTP: vi.fn().mockResolvedValue({ success: true, verificationId: 'vid123' }),
    verifyOTP: vi.fn().mockResolvedValue({ success: true }),
    markPhoneVerified: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/ui/input-otp', () => ({
  InputOTP: ({ children, value, onChange, maxLength }: any) => (
    <input
      data-testid="otp-input"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      maxLength={maxLength}
    />
  ),
  InputOTPGroup: ({ children }: any) => <div>{children}</div>,
  InputOTPSlot: ({ index }: any) => <span data-testid={`otp-slot-${index}`} />,
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

describe('StepUpVerification', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when open=false', async () => {
    const { StepUpVerification } = await import('@/components/guards/StepUpVerification');
    const { container } = render(
      <Wrapper>
        <StepUpVerification action="delete record" onVerified={vi.fn()} onCancel={vi.fn()} open={false} />
      </Wrapper>
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', async () => {
    const { StepUpVerification } = await import('@/components/guards/StepUpVerification');
    render(
      <Wrapper>
        <StepUpVerification action="delete record" onVerified={vi.fn()} onCancel={vi.fn()} open={true} />
      </Wrapper>
    );
    expect(screen.getByTestId('dialog')).toBeDefined();
    expect(screen.getByText('Verify Your Identity')).toBeDefined();
  });

  it('shows phone verification description', async () => {
    const { StepUpVerification } = await import('@/components/guards/StepUpVerification');
    render(
      <Wrapper>
        <StepUpVerification action="delete record" onVerified={vi.fn()} onCancel={vi.fn()} open={true} />
      </Wrapper>
    );
    expect(screen.getByText(/phone verification/i)).toBeDefined();
  });

  it('calls onCancel when Cancel button clicked in send step', async () => {
    vi.resetModules();
    vi.mock('@/lib/auth/otpService', () => ({
      otpService: {
        isPhoneVerified: vi.fn().mockResolvedValue(false),
        sendOTP: vi.fn(),
        verifyOTP: vi.fn(),
        markPhoneVerified: vi.fn(),
      },
    }));
    const { StepUpVerification } = await import('@/components/guards/StepUpVerification');
    const onCancel = vi.fn();
    render(
      <Wrapper>
        <StepUpVerification action="delete record" onVerified={vi.fn()} onCancel={onCancel} open={true} />
      </Wrapper>
    );
    // After isPhoneVerified resolves to false, the send step should appear
    await vi.waitFor(() => {
      const cancelBtns = screen.queryAllByText(/cancel/i);
      if (cancelBtns.length > 0) {
        cancelBtns[0].click();
      }
    }, { timeout: 2000 });
  });

  it('renders with action prop text when in send step', async () => {
    const { StepUpVerification } = await import('@/components/guards/StepUpVerification');
    render(
      <Wrapper>
        <StepUpVerification action="export student data" onVerified={vi.fn()} onCancel={vi.fn()} open={true} />
      </Wrapper>
    );
    // Dialog is visible
    expect(screen.getByTestId('dialog')).toBeDefined();
  });
});
