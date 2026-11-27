// INV-VERIFY-024-CLASS: Enumerates every portal source file that renders PasswordInput so each form gets a rendered autocomplete case.
/**
 * BP-BLUEPRINT-0145-R01-AC-001 (password-manager use) — every form that
 * renders the shared PasswordInput, with the REAL component, and the
 * `autocomplete` value each password field actually carries:
 *
 *   sign-in (pages/Auth)                          current-password
 *   step-up re-authentication (StepUpDialog)      current-password
 *   link completion (LinkCompletionForm) x2       new-password
 *   recovery reset (pages/ResetPassword)          new-password
 *   forced change (ChangePasswordPrompt) x2       new-password
 *   sign-up (signup/SignupForm) x2                new-password
 *   school-admin sign-up (SchoolAdminSignup)      new-password
 *   school-admin personal info step               new-password
 *   new sign-up password step x2                  new-password
 *
 * Sign-in and step-up re-enter the existing password, so a password manager
 * must fill the saved one and must not offer to generate one; set, reset and
 * change fields keep `new-password` so a manager offers to create one. A
 * change form's "current password" field, if one is added, is
 * `current-password`. A missing form in this list is a form whose behaviour
 * is unpinned.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

vi.mock('@/hooks/useAuthRedirect', () => ({
  useAuthRedirect: () => ({ user: null, isLoading: false, showRedirectMessage: false, refreshUserData: vi.fn() }),
}));
// A stable toast: ResetPassword's link-reading effect depends on its identity.
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/pages/auth/mfa-ceremony-redirect.helper', () => ({
  useMfaCeremonyRedirect: vi.fn(),
  clearMfaRequired: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null, isLoading: false, profile: null, roles: [], refreshUserData: vi.fn() }),
}));
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      signInWithOAuth: vi.fn(),
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    },
  },
}));
vi.mock('@/lib/api/profile', () => ({ markPasswordChanged: vi.fn() }));
vi.mock('@/lib/web-session/bff-elevation', () => ({ elevateBffSession: vi.fn() }));

import Auth from '@/pages/Auth';
import ResetPassword from '@/pages/ResetPassword';
import SchoolAdminSignup from '@/pages/SchoolAdminSignup';
import { SchoolAdminSignupPersonalInfo } from '@/pages/SchoolAdminSignupPersonalInfo';
import { NewSignupPasswordStep } from '@/pages/NewSignupPasswordStep';
import { StepUpDialog } from '@/components/web-session/StepUpDialog';
import { LinkCompletionForm } from '@/components/web-session/LinkCompletionForm';
import { ChangePasswordPrompt } from '@/components/auth/ChangePasswordPrompt';
import { SignupForm } from '@/components/auth/signup/SignupForm';

const LINK = `#token=${'A'.repeat(43)}`;

/** Source files (not tests) that render the shared PasswordInput, pinned by the cases below. */
const PINNED_USERS = [
  'components/auth/ChangePasswordPrompt.tsx',
  'components/auth/signup/SignupForm.tsx',
  'components/web-session/LinkCompletionForm.tsx',
  'components/web-session/StepUpDialog.tsx',
  'pages/Auth.tsx',
  'pages/NewSignupPasswordStep.tsx',
  'pages/ResetPassword.tsx',
  'pages/SchoolAdminSignup.tsx',
  'pages/SchoolAdminSignupPersonalInfo.tsx',
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return name === 'tests' ? [] : sourceFiles(full);
    return /\.tsx?$/.test(name) && !/\.(test|spec)\.tsx?$/.test(name) ? [full] : [];
  });
}

function wrap(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

function autocompleteOf(id: string): string | null {
  const input = document.getElementById(id);
  expect(input, `#${id} is rendered`).toBeInstanceOf(HTMLInputElement);
  return (input as HTMLInputElement).getAttribute('autocomplete');
}

function passwordFieldModes(): string[] {
  return Array.from(document.querySelectorAll('input[type="password"]')).map(
    (input) => input.getAttribute('autocomplete') ?? '(none)',
  );
}

describe('PasswordInput autocomplete in every form that uses it', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('pins every source file that renders PasswordInput', () => {
    const src = resolve(process.cwd(), 'src');
    const users = sourceFiles(src)
      .filter((file) => !file.endsWith(join('components', 'auth', 'PasswordInput.tsx')))
      .filter((file) => /from ["']@\/components\/auth\/PasswordInput["']/.test(readFileSync(file, 'utf8')))
      .map((file) => relative(src, file).split('\\').join('/'))
      .sort();
    expect(users).toEqual(PINNED_USERS);
  });

  it('sign-in (pages/Auth) lets a password manager fill the saved password', () => {
    wrap(<Auth />);
    expect(autocompleteOf('password')).toBe('current-password');
    expect(passwordFieldModes()).toEqual(['current-password']);
  });

  it('step-up re-authentication (StepUpDialog) lets a password manager fill the saved password', () => {
    wrap(
      <StepUpDialog
        open
        purpose="ROLE_GRANT"
        factors={[{ ref: 'factor-1', label: 'Phone' }]}
        onClose={vi.fn()}
        onElevated={vi.fn()}
      />,
    );
    expect(autocompleteOf('step-up-password')).toBe('current-password');
    expect(passwordFieldModes()).toEqual(['current-password']);
  });

  it.each(['recovery', 'setup'] as const)('link completion (%s) sets a new password in both fields', async (kind) => {
    window.history.replaceState(null, '', `/auth/${kind}`);
    window.location.hash = LINK;
    wrap(<LinkCompletionForm kind={kind} onSignIn={vi.fn()} />);
    await waitFor(() => expect(passwordFieldModes()).toHaveLength(2));
    expect(passwordFieldModes()).toEqual(['new-password', 'new-password']);
  });

  it('recovery reset (pages/ResetPassword) sets a new password', async () => {
    window.history.replaceState(null, '', '/reset-password');
    window.location.hash = LINK;
    wrap(<ResetPassword />);
    await waitFor(() => expect(document.getElementById('new-password')).not.toBeNull());
    expect(autocompleteOf('new-password')).toBe('new-password');
    expect(passwordFieldModes().every((mode) => mode !== 'current-password')).toBe(true);
  });

  it('forced change (ChangePasswordPrompt) sets a new password in both fields', () => {
    wrap(<ChangePasswordPrompt onPasswordChanged={vi.fn()} />);
    expect(autocompleteOf('new-password')).toBe('new-password');
    expect(autocompleteOf('confirm-password')).toBe('new-password');
  });

  it('sign-up (signup/SignupForm) sets a new password in both fields', () => {
    wrap(
      <SignupForm
        setupType="standalone"
        formData={{ firstName: '', lastName: '', email: '', password: '', confirmPassword: '', schoolName: '', schoolType: '', country: '' }}
        setFormData={vi.fn()}
        errors={{}}
        isLoading={false}
        onSubmit={vi.fn()}
        onChangeSetupType={vi.fn()}
        onSocialSignup={vi.fn()}
      />,
    );
    expect(passwordFieldModes()).toEqual(['new-password', 'new-password']);
  });

  it('school-admin sign-up (pages/SchoolAdminSignup) sets a new password', () => {
    wrap(<SchoolAdminSignup />);
    expect(passwordFieldModes()).toEqual(['new-password']);
  });

  it('school-admin personal info step sets a new password', () => {
    wrap(
      <SchoolAdminSignupPersonalInfo
        formData={{ fullName: '', email: '', password: '', schoolName: '', schoolLevel: '', country: '', acceptedTerms: false }}
        setFormData={vi.fn()}
        errors={{}}
      />,
    );
    expect(passwordFieldModes()).toEqual(['new-password']);
  });

  it('new sign-up password step sets a new password in both fields', () => {
    wrap(
      <NewSignupPasswordStep
        password=""
        onPasswordChange={vi.fn()}
        confirmPassword=""
        onConfirmPasswordChange={vi.fn()}
        onSubmit={vi.fn()}
        isLoading={false}
      />,
    );
    expect(passwordFieldModes()).toEqual(['new-password', 'new-password']);
    expect(screen.queryAllByLabelText(/password/i).length).toBeGreaterThan(0);
  });
});
