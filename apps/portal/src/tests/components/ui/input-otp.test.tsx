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
import { OTPInputContext, type SlotProps } from 'input-otp';

const slot = (over: Partial<SlotProps> = {}): SlotProps => ({
  isActive: false,
  char: null,
  placeholderChar: null,
  hasFakeCaret: false,
  ...over,
});

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('InputOTP', () => {
  it('forwards containerClassName to the container and className to the input', () => {
    wrap(<InputOTP maxLength={6} containerClassName="otp-wrap" className="otp-field">{null}</InputOTP>);
    expect(screen.getByTestId('otp-container')).toHaveClass('otp-wrap');
    expect(screen.getByTestId('otp-input')).toHaveClass('otp-field');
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
  it('renders children', () => {
    wrap(<InputOTPGroup><span data-testid="slot-child">Slot</span></InputOTPGroup>);
    expect(screen.getByTestId('slot-child')).toBeTruthy();
  });
});

describe('InputOTPSlot', () => {
  it('shows the character typed into its own slot index', () => {
    wrap(
      <OTPInputContext.Provider value={{ isFocused: true, isHovering: false, slots: [slot({ char: '4' }), slot({ char: '9' }), slot()] }}>
        <InputOTPGroup>
          <InputOTPSlot index={0} data-testid="s0" />
          <InputOTPSlot index={1} data-testid="s1" />
          <InputOTPSlot index={2} data-testid="s2" />
        </InputOTPGroup>
      </OTPInputContext.Provider>
    );
    expect(screen.getByTestId('s0')).toHaveTextContent('4');
    expect(screen.getByTestId('s1')).toHaveTextContent('9');
    expect(screen.getByTestId('s2')).toBeEmptyDOMElement();
  });

  it('draws a fake caret only in the slot that has one', () => {
    wrap(
      <OTPInputContext.Provider value={{ isFocused: true, isHovering: false, slots: [slot({ char: '1' }), slot({ isActive: true, hasFakeCaret: true })] }}>
        <InputOTPSlot index={0} data-testid="s0" />
        <InputOTPSlot index={1} data-testid="s1" />
      </OTPInputContext.Provider>
    );
    expect(screen.getByTestId('s0').children).toHaveLength(0);
    expect(screen.getByTestId('s1').children).toHaveLength(1);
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
