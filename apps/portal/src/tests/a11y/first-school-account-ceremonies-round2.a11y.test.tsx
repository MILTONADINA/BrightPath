import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SetupAccount from '@/pages/SetupAccount';
import MfaCeremonyPage from '@/pages/auth/MfaCeremonyPage';
import { CEREMONY_COPY } from '@/lib/web-session/bff-ceremonies-client';
import { MFA_MESSAGES } from '@/components/auth-ceremonies/mfa/mfa-messages';
import { SIGN_IN_MFA_COPY } from '@/components/auth-ceremonies/mfa/SignInMfaStep.helpers';
import { mountGuarded } from '../unsaved-input/guard-test-helper';
import { expectFocusNotSuppressed, reachedByTab, wcagAxe } from './g56-helpers';
const api = vi.hoisted(() => ({ complete: vi.fn(), factors: vi.fn() }));
vi.mock('@/lib/web-session/bff-ceremonies-client', async (original) => ({
  ...(await original<typeof import('@/lib/web-session/bff-ceremonies-client')>()), completeLinkCeremony: api.complete,
}));
vi.mock('@/lib/api/auth/web-session', async (original) => ({
  ...(await original<typeof import('@/lib/api/auth/web-session')>()), webSessionMfa: { factors: api.factors },
}));
beforeEach(() => {
  vi.stubEnv('VITE_PORTAL_SESSION_MODE', 'bff'); api.complete.mockReset(); api.factors.mockReset();
  window.location.hash = `#token=${'a'.repeat(43)}`;
});
afterEach(() => { vi.unstubAllEnvs(); window.location.hash = ''; });
it('account setup populated form has named controls, complete keyboard order and axe coverage', async () => {
  const { container } = mountGuarded(<SetupAccount />);
  expect(screen.getByRole('heading', { level: 1, name: 'Set up your account' })).toBeInTheDocument();
  const user = userEvent.setup();
  await user.tab(); expect(screen.getByLabelText(/^New password/)).toHaveFocus();
  await user.tab(); expect(screen.getAllByRole('button', { name: 'Show password' })[0]).toHaveFocus();
  await user.tab(); expect(screen.getByLabelText(/^Confirm new password/)).toHaveFocus();
  await user.tab(); expect(screen.getAllByRole('button', { name: 'Show password' })[1]).toHaveFocus();
  await user.tab(); const submit = screen.getByRole('button', { name: 'Set password' });
  expect(submit).toHaveFocus(); expectFocusNotSuppressed(submit);
  expect(await wcagAxe(container)).toHaveNoViolations();
});
it('account setup empty/invalid link has an announced recovery action and axe coverage', async () => {
  window.location.hash = '';
  const { container } = mountGuarded(<SetupAccount />);
  expect(screen.getByRole('heading', { name: 'Link no longer valid' })).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent(CEREMONY_COPY.linkInvalid);
  expect(await reachedByTab(screen.getByRole('button', { name: 'Go to sign in' }))).toBe(true);
  expect(await wcagAxe(container)).toHaveNoViolations();
});
for (const state of ['loading', 'error', 'done']) {
  it(`account setup ${state} state has readable feedback and axe coverage`, async () => {
    if (state === 'loading') api.complete.mockReturnValue(new Promise(() => undefined));
    if (state === 'error') api.complete.mockResolvedValue({ ok: false, failure: 'degraded' });
    if (state === 'done') api.complete.mockResolvedValue({ ok: true, value: null });
    const { container } = mountGuarded(<SetupAccount />);
    for (const label of [/^New password/, /^Confirm new password/]) fireEvent.change(screen.getByLabelText(label), { target: { value: 'Test-password-1!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set password' }));
    if (state === 'loading') expect(await screen.findByRole('button', { name: 'Saving...' })).toBeDisabled();
    if (state === 'error') expect(await screen.findByRole('alert')).not.toBeEmptyDOMElement();
    if (state === 'done') expect(await screen.findByRole('heading', { name: 'Password set' })).toBeInTheDocument();
    expect(await wcagAxe(container)).toHaveNoViolations();
  });
}
for (const state of ['loading', 'empty', 'error', 'populated']) {
  it(`MFA ${state} screen exposes named status, keyboard recovery and axe coverage`, async () => {
    if (state === 'loading') api.factors.mockReturnValue(new Promise(() => undefined));
    if (state === 'empty') api.factors.mockResolvedValue([]);
    if (state === 'error') api.factors.mockRejectedValue(new Error('Unavailable'));
    if (state === 'populated') api.factors.mockResolvedValue([
      { factor_id: 'factor-1', friendly_name: 'First app', verified: true },
      { factor_id: 'factor-2', friendly_name: 'Second app', verified: true },
    ]);
    const { container } = mountGuarded(<MfaCeremonyPage />);
    expect(screen.getByRole('heading', { name: MFA_MESSAGES.title })).toBeInTheDocument();
    if (state === 'loading') expect(screen.getByText(SIGN_IN_MFA_COPY.loading).closest('[role="status"]')).toHaveTextContent(SIGN_IN_MFA_COPY.loading);
    if (state === 'empty') {
      expect(await screen.findByText(SIGN_IN_MFA_COPY.noFactor)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Add authenticator' })).toBeEnabled();
    }
    if (state === 'error') {
      expect(await screen.findByRole('alert')).toHaveTextContent(MFA_MESSAGES.errors.unavailable);
      expect(await reachedByTab(screen.getByRole('button', { name: 'Try again' }))).toBe(true);
    }
    if (state === 'populated') {
      const first = await screen.findByRole('radio', { name: 'First app' });
      expect(first).toBeChecked(); expect(await reachedByTab(first)).toBe(true);
      const user = userEvent.setup(); await user.keyboard('{ArrowDown}');
      expect(screen.getByRole('radio', { name: 'Second app' })).toBeChecked();
      await user.tab(); const code = screen.getByRole('textbox', { name: new RegExp(MFA_MESSAGES.codeLabel) });
      expect(code).toHaveFocus(); expectFocusNotSuppressed(code);
      fireEvent.change(code, { target: { value: '123456' } });
      await waitFor(() => expect(screen.getByRole('button', { name: 'Verify code' })).toBeEnabled());
    }
    expect(await wcagAxe(container)).toHaveNoViolations();
  });
}
