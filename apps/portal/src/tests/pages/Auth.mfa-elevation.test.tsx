/**
 * US-05.4 sign-in challenge on /auth: the profile and roles the provider read
 * while the session was still aal1 were refused (MfaPolicyGuard 403) and
 * settled empty. The post-login redirect must not run on that stale state:
 * the step's elevation reloads the user data first, and only then releases
 * the redirect hold.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const refreshUserData = vi.fn<() => Promise<void>>();
const holds: boolean[] = [];
const last = (values: boolean[]) => values[values.length - 1];

vi.mock('@/hooks/useAuthRedirect', () => ({
  useAuthRedirect: (holdForMfa: boolean) => {
    holds.push(holdForMfa);
    return { user: null, isLoading: false, showRedirectMessage: false, refreshUserData };
  },
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/lib/api/auth/web-session', () => ({
  currentWebSessionPrincipal: () => ({ mfaRequired: true }),
  webSessionLogout: vi.fn(() => Promise.resolve()),
}));
vi.mock('@/pages/auth/mfa-ceremony-redirect.helper', () => ({ useMfaCeremonyRedirect: vi.fn(), clearMfaRequired: vi.fn() }));
vi.mock('@/components/auth-ceremonies/mfa/SignInMfaStep', () => ({
  SignInMfaStep: ({ onElevated }: { onElevated: (p: unknown) => void }) => (
    <button type="button" onClick={() => onElevated({ assurance: 'aal2', mfaRequired: false })}>
      elevate
    </button>
  ),
}));

import Auth from '@/pages/Auth';

describe('Auth sign-in challenge elevation', () => {
  beforeEach(() => {
    holds.length = 0;
    refreshUserData.mockReset();
  });

  it('reloads profile and roles after the challenge, and holds the redirect until they are back', async () => {
    let finish!: () => void;
    refreshUserData.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
    render(<MemoryRouter><Auth /></MemoryRouter>);
    expect(last(holds)).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'elevate' }));
    expect(refreshUserData).toHaveBeenCalledTimes(1);
    // The aal1 roles are still in state: no redirect decision yet.
    expect(last(holds)).toBe(true);
    expect(screen.getByRole('button', { name: 'elevate' })).toBeTruthy();

    await act(async () => { finish(); });
    expect(last(holds)).toBe(false);
  });

  it('a failed reload (e.g. 429) keeps the hold and shows the retryable error instead of routing', async () => {
    refreshUserData.mockRejectedValueOnce(new Error('Too many requests'));
    render(<MemoryRouter><Auth /></MemoryRouter>);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'elevate' })); });
    expect(refreshUserData).toHaveBeenCalledTimes(1);
    // The redirect never sees the empty/stale data: the hold stays on.
    expect(holds.every((hold) => hold)).toBe(true);
    expect(screen.getByText('Unable to load your account')).toBeTruthy();

    // Retry reloads again; only a successful reload releases the hold.
    refreshUserData.mockResolvedValueOnce(undefined);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /try again/i })); });
    expect(refreshUserData).toHaveBeenCalledTimes(2);
    expect(last(holds)).toBe(false);
  });
});
