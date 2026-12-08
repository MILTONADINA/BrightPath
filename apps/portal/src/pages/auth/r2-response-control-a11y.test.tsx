import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { runAxe } from '@/lib/a11y/run-axe';
import { SignInMfaStep } from '@/components/auth-ceremonies/mfa/SignInMfaStep';
import { MFA_MESSAGES } from '@/components/auth-ceremonies/mfa/mfa-messages';
import { MfaTransportError } from '@/components/auth-ceremonies/mfa/mfa-transport';
import Auth from '../Auth';

const mocks = vi.hoisted(() => ({ login: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/auth/usernameAuth', () => ({ loginWithUsernameOrEmail: mocks.login }));
vi.mock('@/hooks/useAuthRedirect', () => ({
  useAuthRedirect: () => ({ showRedirectMessage: false, refreshUserData: vi.fn() }),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/pages/auth/mfa-ceremony-redirect.helper', () => ({
  useMfaCeremonyRedirect: vi.fn(),
  clearMfaRequired: vi.fn(),
}));
vi.mock('@/pages/AuthFooterLinks', () => ({ AuthFooterLinks: () => null }));
vi.mock('@/lib/api/auth/web-session', async (original) => {
  const actual = await original<typeof import('@/lib/api/auth/web-session')>();
  return { ...actual, currentWebSessionPrincipal: () => null };
});

const CONTROL = 'BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001';

describe(CONTROL, () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('sign-in title is a level-one heading without the splash screen', () => {
    render(
      <MemoryRouter>
        <Auth />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Welcome back' })).toBeInTheDocument();
  });

  it('BP-GLOBAL-AC-008 sign-in controls are named; refusal is textual, announced and focused', async () => {
    mocks.login.mockResolvedValue({ success: false, error: 'Authentication failed' });
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter>
        <Auth />
      </MemoryRouter>
    );
    expect(screen.getByRole('textbox', { name: /Email/ })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: /show password/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Have an invitation? Activate your account' })
    ).toBeInTheDocument();
    expect((await runAxe(container)).violations).toEqual([]);
    await user.type(screen.getByRole('textbox', { name: /Email/ }), 'teacher@example.test');
    await user.type(screen.getByLabelText(/^Password/), 'incorrect');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/try|check/i);
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.getByRole('textbox', { name: /Email/ })).toHaveValue('teacher@example.test');
    expect((await runAxe(container)).violations).toEqual([]);
  });

  it('BP-GLOBAL-AC-008 two-step controls are named; refusal is announced and focuses the code field', async () => {
    const user = userEvent.setup();
    const transport = {
      challenge: vi.fn().mockRejectedValue(new MfaTransportError('MFA.CODE_REJECTED', true)),
    };
    const { container } = render(
      <SignInMfaStep
        onElevated={vi.fn()}
        onCancel={vi.fn()}
        transport={transport}
        listFactors={async () => [
          { factor_id: 'factor-test', friendly_name: 'Work phone', verified: true },
        ]}
      />
    );
    const code = await screen.findByRole('textbox', { name: new RegExp(MFA_MESSAGES.codeLabel) });
    expect(screen.getByRole('heading', { name: 'Two-step sign-in' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Verify code' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /cancel|back/i })).toBeInTheDocument();
    expect((await runAxe(container)).violations).toEqual([]);
    await user.type(code, '123456');
    await user.click(screen.getByRole('button', { name: 'Verify code' }));
    await waitFor(() => expect(screen.getByRole('alert')).not.toBeEmptyDOMElement());
    expect(screen.getByRole('alert')).toHaveAttribute('aria-live', 'assertive');
    expect(code).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => expect(code).toHaveFocus());
    expect((await runAxe(container)).violations).toEqual([]);
  });

  it('BP-GLOBAL-AC-005 offline two-step visibly refuses without sending a challenge', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const transport = { challenge: vi.fn() };
    try {
      render(
        <SignInMfaStep
          onElevated={vi.fn()}
          onCancel={vi.fn()}
          transport={transport}
          listFactors={async () => [
            { factor_id: 'factor-test', friendly_name: 'Work phone', verified: true },
          ]}
        />
      );
      await screen.findByRole('textbox', { name: new RegExp(MFA_MESSAGES.codeLabel) });
      expect(screen.getByText(MFA_MESSAGES.offline)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Verify code' })).toBeDisabled();
      expect(transport.challenge).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
    }
  });
});
