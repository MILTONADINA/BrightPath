import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

// Mock input-otp since it uses DOM APIs not available in jsdom
vi.mock('input-otp', () => ({
  OTPInput: React.forwardRef<HTMLDivElement, any>(({ className, containerClassName, maxLength, children, render: _render }, ref) => (
    <div ref={ref} className={containerClassName} data-testid="otp-container">
      <div
        className={className}
        data-maxlength={maxLength}
        data-testid="otp-input"
      />
      {children}
    </div>
  )),
  OTPInputContext: React.createContext({
    slots: Array(6).fill(0).map(() => ({ char: null, hasFakeCaret: false, isActive: false })),
  }),
}));

import { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator } from '@/components/ui/input-otp';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('InputOTP', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<InputOTP maxLength={6}>{null}</InputOTP>);
    expect(container).toBeTruthy();
  });

  it('renders OTP container', () => {
    wrap(<InputOTP maxLength={6}>{null}</InputOTP>);
    expect(screen.getByTestId('otp-container')).toBeTruthy();
  });

  it('passes maxLength to underlying OTP element', () => {
    wrap(<InputOTP maxLength={4}>{null}</InputOTP>);
    const input = screen.getByTestId('otp-input');
    expect(input.getAttribute('data-maxlength')).toBe('4');
  });
});

describe('InputOTPGroup', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<InputOTPGroup><div>slot</div></InputOTPGroup>);
    expect(container).toBeTruthy();
  });

  it('renders children', () => {
    wrap(<InputOTPGroup><span data-testid="slot-child">Slot</span></InputOTPGroup>);
    expect(screen.getByTestId('slot-child')).toBeTruthy();
  });
});

describe('InputOTPSlot', () => {
  it('renders slot at index 0', () => {
    const { container } = wrap(
      <InputOTP maxLength={6}>
        <InputOTPGroup>
          <InputOTPSlot index={0} />
        </InputOTPGroup>
      </InputOTP>
    );
    expect(container).toBeTruthy();
  });

  it('renders multiple slots', () => {
    const { container } = wrap(
      <InputOTP maxLength={6}>
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
        </InputOTPGroup>
      </InputOTP>
    );
    expect(container).toBeTruthy();
  });
});

describe('InputOTPSeparator', () => {
  it('renders separator with role="separator"', () => {
    wrap(<InputOTPSeparator />);
    expect(screen.getByRole('separator')).toBeTruthy();
  });

  it('renders separator icon', () => {
    wrap(<InputOTPSeparator />);
    const sep = screen.getByRole('separator');
    expect(sep).toBeTruthy();
  });
});
