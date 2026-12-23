import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/input', () => ({
  Input: React.forwardRef(({ ...props }: any, ref: any) => <input ref={ref} data-testid="code-input" {...props} />),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

import { VerificationCodeInput, ResendSection } from '@/components/auth/VerificationCodeInput';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const emptyCode = ['', '', '', '', '', ''];
const fullCode = ['1', '2', '3', '4', '5', '6'];

describe('VerificationCodeInput', () => {
  it('rejects a non-digit, and verifies the joined code once the last digit is typed', () => {
    const setCode = vi.fn();
    const setError = vi.fn();
    const onVerify = vi.fn();
    const { getByLabelText } = wrap(
      <VerificationCodeInput
        code={['1', '2', '3', '4', '5', '']}
        setCode={setCode}
        isVerifying={false}
        onVerify={onVerify}
        setError={setError}
      />
    );
    const last = getByLabelText('Digit 6');
    fireEvent.change(last, { target: { value: 'x' } });
    expect(setCode).not.toHaveBeenCalled();
    expect(onVerify).not.toHaveBeenCalled();

    fireEvent.change(last, { target: { value: '6' } });
    expect(setCode).toHaveBeenCalledWith(['1', '2', '3', '4', '5', '6']);
    expect(setError).toHaveBeenCalledWith(null);
    expect(onVerify).toHaveBeenCalledWith('123456');
  });

  it('verifies a pasted six-digit code and ignores a malformed paste', () => {
    const setCode = vi.fn();
    const onVerify = vi.fn();
    const { getByLabelText } = wrap(
      <VerificationCodeInput
        code={emptyCode}
        setCode={setCode}
        isVerifying={false}
        onVerify={onVerify}
        setError={vi.fn()}
      />
    );
    fireEvent.paste(getByLabelText('Digit 1'), { clipboardData: { getData: () => '12ab56' } });
    expect(onVerify).not.toHaveBeenCalled();
    fireEvent.paste(getByLabelText('Digit 1'), { clipboardData: { getData: () => ' 654321 ' } });
    expect(setCode).toHaveBeenCalledWith(['6', '5', '4', '3', '2', '1']);
    expect(onVerify).toHaveBeenCalledWith('654321');
  });

  it('renders 6 code input fields', () => {
    const { getAllByTestId } = wrap(
      <VerificationCodeInput
        code={emptyCode}
        setCode={vi.fn()}
        isVerifying={false}
        onVerify={vi.fn()}
        setError={vi.fn()}
      />
    );
    expect(getAllByTestId('code-input').length).toBe(6);
  });

  it('renders Enter Verification Code label', () => {
    const { getByText } = wrap(
      <VerificationCodeInput
        code={emptyCode}
        setCode={vi.fn()}
        isVerifying={false}
        onVerify={vi.fn()}
        setError={vi.fn()}
      />
    );
    expect(getByText('Enter Verification Code')).toBeTruthy();
  });

  it('renders Verify Email button', () => {
    const { getByText } = wrap(
      <VerificationCodeInput
        code={emptyCode}
        setCode={vi.fn()}
        isVerifying={false}
        onVerify={vi.fn()}
        setError={vi.fn()}
      />
    );
    expect(getByText('Verify Email')).toBeTruthy();
  });

  it('disables Verify Email button when code is incomplete', () => {
    const { getByText } = wrap(
      <VerificationCodeInput
        code={emptyCode}
        setCode={vi.fn()}
        isVerifying={false}
        onVerify={vi.fn()}
        setError={vi.fn()}
      />
    );
    const btn = getByText('Verify Email').closest('button');
    expect(btn?.disabled).toBe(true);
  });

  it('enables Verify Email button when code is complete', () => {
    const { getByText } = wrap(
      <VerificationCodeInput
        code={fullCode}
        setCode={vi.fn()}
        isVerifying={false}
        onVerify={vi.fn()}
        setError={vi.fn()}
      />
    );
    const btn = getByText('Verify Email').closest('button');
    expect(btn?.disabled).toBe(false);
  });

  it('disables inputs when isVerifying is true', () => {
    const { getAllByTestId } = wrap(
      <VerificationCodeInput
        code={emptyCode}
        setCode={vi.fn()}
        isVerifying={true}
        onVerify={vi.fn()}
        setError={vi.fn()}
      />
    );
    const inputs = getAllByTestId('code-input');
    inputs.forEach((input) => expect((input as HTMLInputElement).disabled).toBe(true));
  });

  it('shows Verifying... when isVerifying is true', () => {
    const { getByText } = wrap(
      <VerificationCodeInput
        code={fullCode}
        setCode={vi.fn()}
        isVerifying={true}
        onVerify={vi.fn()}
        setError={vi.fn()}
      />
    );
    expect(getByText('Verifying...')).toBeTruthy();
  });

  it('shows expiry notice', () => {
    const { getByText } = wrap(
      <VerificationCodeInput
        code={emptyCode}
        setCode={vi.fn()}
        isVerifying={false}
        onVerify={vi.fn()}
        setError={vi.fn()}
      />
    );
    expect(getByText('Code expires in 24 hours')).toBeTruthy();
  });

  it('displays values in the inputs', () => {
    const { getAllByTestId } = wrap(
      <VerificationCodeInput
        code={['1', '2', '3', '', '', '']}
        setCode={vi.fn()}
        isVerifying={false}
        onVerify={vi.fn()}
        setError={vi.fn()}
      />
    );
    const inputs = getAllByTestId('code-input') as HTMLInputElement[];
    expect(inputs[0].value).toBe('1');
    expect(inputs[1].value).toBe('2');
    expect(inputs[2].value).toBe('3');
  });
});

describe('ResendSection', () => {
  it('shows the no-code prompt above an enabled Resend Code button when idle', () => {
    const { getByText, getByRole } = wrap(
      <ResendSection isResending={false} resendCooldown={0} onResend={vi.fn()} />
    );
    expect(getByText("Didn't receive the code?")).toBeTruthy();
    expect(getByRole('button', { name: 'Resend Code' })).toBeEnabled();
  });

  it('renders Resend Code button when cooldown is 0', () => {
    const { getByText } = wrap(
      <ResendSection isResending={false} resendCooldown={0} onResend={vi.fn()} />
    );
    expect(getByText('Resend Code')).toBeTruthy();
  });

  it('shows cooldown countdown when resendCooldown > 0', () => {
    const { getByText } = wrap(
      <ResendSection isResending={false} resendCooldown={30} onResend={vi.fn()} />
    );
    expect(getByText('Resend code in 30s')).toBeTruthy();
  });

  it('shows Resending... when isResending is true', () => {
    const { getByText } = wrap(
      <ResendSection isResending={true} resendCooldown={0} onResend={vi.fn()} />
    );
    expect(getByText('Resending...')).toBeTruthy();
  });

  it('disables button when isResending is true', () => {
    const { getByText } = wrap(
      <ResendSection isResending={true} resendCooldown={0} onResend={vi.fn()} />
    );
    const btn = getByText('Resending...').closest('button');
    expect(btn?.disabled).toBe(true);
  });

  it('disables button when resendCooldown > 0', () => {
    const { getByText } = wrap(
      <ResendSection isResending={false} resendCooldown={10} onResend={vi.fn()} />
    );
    const btn = getByText('Resend code in 10s').closest('button');
    expect(btn?.disabled).toBe(true);
  });

  it('calls onResend when button is clicked and not disabled', () => {
    const onResend = vi.fn();
    const { getByText } = wrap(
      <ResendSection isResending={false} resendCooldown={0} onResend={onResend} />
    );
    fireEvent.click(getByText('Resend Code'));
    expect(onResend).toHaveBeenCalled();
  });
});
