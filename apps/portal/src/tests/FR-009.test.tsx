/**
 * Feature 40 FR-009 (BP-UX-ERROR-RECOVERY-001): validation and pre-auth errors
 * keep entered work, never reveal whether an account exists, and name a safe
 * next action in plain language.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describeFormError, preAuthFailureMessage, UX_FORM_COPY } from '@/components/ux/ux-form-errors';

const login = vi.fn();
vi.mock('@/lib/auth/usernameAuth', () => ({ loginWithUsernameOrEmail: (...a: unknown[]) => login(...a) }));
vi.mock('@/lib/auth/supabase-client', () => ({ supabase: { auth: { resetPasswordForEmail: vi.fn() } } }));
vi.mock('@/hooks/useAuthRedirect', () => ({ useAuthRedirect: () => ({ user: null, showRedirectMessage: false }) }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { error: vi.fn(), log: vi.fn(), warn: vi.fn() } }));
vi.mock('@/components/auth/SocialLoginButtons', () => ({ SocialLoginButtons: () => null }));
vi.mock('@/pages/AuthFooterLinks', () => ({ AuthFooterLinks: () => null }));
vi.mock('@/components/auth/PasswordInput', () => ({
  PasswordInput: ({ id, value, onChange, label }: { id: string; value: string; onChange: (v: string) => void; label: string }) => (
    <label>
      {label}
      <input id={id} type="password" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  ),
}));

import Auth from '@/pages/Auth';

async function attempt(error: string) {
  login.mockResolvedValueOnce({ success: false, error });
  const user = userEvent.setup();
  const view = render(
    <MemoryRouter>
      <Auth />
    </MemoryRouter>,
  );
  await user.type(screen.getByLabelText(/Email/), 'amina@school.example');
  await user.type(screen.getByLabelText('Password'), 'not-the-password');
  await user.click(screen.getByRole('button', { name: /Sign in/ }));
  const text = (await screen.findByRole('alert')).textContent;
  const email = (screen.getByLabelText(/Email/) as HTMLInputElement).value;
  view.unmount();
  return { text, email };
}

describe('FR-009 pre-auth and validation errors on real screens', () => {
  beforeEach(() => login.mockReset());

  it('an unknown account and a wrong password show the same neutral copy and keep the entries', async () => {
    const unknown = await attempt('User not found');
    const wrong = await attempt('Invalid login credentials');
    expect(unknown.text).toBe(UX_FORM_COPY.preAuthFailure);
    expect(wrong.text).toBe(unknown.text);
    expect(unknown.text).not.toMatch(/not found|no account|exists|registered/i);
    expect(unknown.email).toBe('amina@school.example');
  });

  it('preAuthFailureMessage never depends on the error', () => {
    expect(preAuthFailureMessage(new Error('User already registered'))).toBe(preAuthFailureMessage(undefined));
  });

  it('maps {path, code} field errors onto named fields and names the next action', () => {
    const error = {
      response: {
        data: {
          error: {
            code: 'VALIDATION.FAILED',
            next_action: 'CORRECT_FIELDS',
            fields: [
              { path: 'student.first_name', code: 'VALIDATION.FIELD_REQUIRED' },
              { path: 'unrendered_field', code: 'VALIDATION.FIELD_INVALID' },
            ],
          },
        },
      },
    };
    const view = describeFormError(error, ['first_name', 'email']);
    expect(view.fieldErrors).toEqual({ first_name: UX_FORM_COPY.fieldCode['VALIDATION.FIELD_REQUIRED'] });
    expect(view.otherFields).toEqual(['unrendered_field']);
    expect(view.summary).toMatch(/everything else you entered is kept/);
  });
});
