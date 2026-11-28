/**
 * G5.6 automated WCAG 2.2 AA checks: the MFA sign-in step (/auth/mfa).
 * States: loading, error (factor list unavailable), populated (code prompt),
 * empty (no factor: enrolment). Keyboard reachability of the primary action
 * and non-suppressed focus. No denied state: the step is pre-authorisation.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { lightTheme } from '@/theme/muiTheme';
import { SignInMfaStep } from '@/components/auth-ceremonies/mfa/SignInMfaStep';
import { SIGN_IN_MFA_COPY } from '@/components/auth-ceremonies/mfa/SignInMfaStep.helpers';
import { expectFocusNotSuppressed, reachedByTab, wcagAxe } from './g56-helpers';

const FACTOR = { factor_id: 'f-1', friendly_name: 'Phone app', verified: true };

function mount(listFactors: () => Promise<never>) {
  return render(
    <ThemeProvider theme={lightTheme}>
      <CssBaseline />
      <SignInMfaStep onElevated={vi.fn()} onCancel={vi.fn()} listFactors={listFactors} />
    </ThemeProvider>,
  );
}

describe('G5.6 MFA sign-in step', () => {
  it('loading state has no violations', async () => {
    const { container } = mount(() => new Promise(() => undefined));
    expect(await screen.findByText(SIGN_IN_MFA_COPY.loading)).toBeInTheDocument();
    expect(await wcagAxe(container)).toHaveNoViolations();
  });

  it('error state has no violations and the retry action is keyboard reachable', async () => {
    const { container } = mount(() => Promise.reject(new Error('down')));
    const retry = await screen.findByRole('button', { name: SIGN_IN_MFA_COPY.retryLoad });
    expect(await wcagAxe(container)).toHaveNoViolations();
    expect(await reachedByTab(retry)).toBe(true);
    expectFocusNotSuppressed(retry);
  });

  it('populated state has no violations and the code field is keyboard reachable', async () => {
    const { container } = mount(() => Promise.resolve([FACTOR] as never));
    const code = await screen.findByLabelText(/code/i);
    expect(await wcagAxe(container)).toHaveNoViolations();
    expect(await reachedByTab(code)).toBe(true);
    expectFocusNotSuppressed(code);
  });

  it('empty (no factor) state has no violations', async () => {
    const { container } = mount(() => Promise.resolve([] as never));
    expect(await screen.findByText(SIGN_IN_MFA_COPY.noFactor)).toBeInTheDocument();
    expect(await wcagAxe(container)).toHaveNoViolations();
  });
});
