/**
 * BPA-AUTH-CEREMONIES — FR-016 (BP-RELEASE-AC-001), FR-009 (OAuth),
 * FR-010 (passkey), FR-002 (password via BFF), US-05.7, O-05-1, O-05-2.
 *
 * A ceremony the release profile does not enable has no reachable success
 * path in the portal: no rendered control, no route entry, and every entry
 * point throws the one generic AUTH_OPERATION_DISABLED error. The enabled
 * password ceremony reaches only the BFF (`webSessionLogin`).
 */
import { createElement, type FormEvent } from 'react';
import type { RouteObject } from 'react-router-dom';
import { MemoryRouter } from 'react-router-dom';
import { render, renderHook, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const webSession = vi.hoisted(() => ({
  webSessionLogin: vi.fn(),
  webSessionStatus: vi.fn(),
  currentWebSessionPrincipal: vi.fn(),
}));

vi.mock('@/lib/api/auth/web-session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/auth/web-session')>();
  return { ...actual, ...webSession };
});
vi.mock('@/hooks/useMFA', () => ({
  useMFA: () => ({
    setupMFAAsync: vi.fn(),
    verifyMFAAsync: vi.fn(),
    removeMFAAsync: vi.fn(),
    isVerifying: false,
    isRemoving: false,
  }),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { AUTH_OPERATION_DISABLED } from '@/lib/auth/authService';
import * as core from '@/lib/api/auth/core';
import * as impersonation from '@/lib/auth/impersonation';
import { useIdentityPasskey } from '@/components/onboarding/steps/user/useIdentityPasskey';
import { IdentityStep } from '@/components/onboarding/steps/user/IdentityStep';
import { useSchoolAdminSignup } from '@/pages/hooks/useSchoolAdminSignup';
import GoogleSSOSetup from '@/pages/integrations/GoogleSSOSetup';
import { adminRoutes } from '@/routes/admin.routes';
import { sharedRoutes } from '@/routes/shared.routes';
import appHeaderSource from '@/components/layout/AppHeader.tsx?raw';

const PRINCIPAL = { userId: 'u-1', tenantId: 't-1', role: 'teacher', mustChangePassword: false };
const CONTROL_PATTERN = /google|microsoft|facebook|twitter|oauth|sso|passkey|biometric|imperson/i;

function allPaths(routes: RouteObject[]): string[] {
  return routes.flatMap((r) => [r.path ?? '', ...allPaths(r.children ?? [])]);
}

function controlNames(): string[] {
  return [...screen.queryAllByRole('button'), ...screen.queryAllByRole('tab'), ...screen.queryAllByRole('link')]
    .map((el) => `${el.textContent ?? ''} ${el.getAttribute('aria-label') ?? ''}`);
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
});

describe('BPA-AUTH-CEREMONIES FR-016 disabled ceremony controls', () => {
  describe('OAuth (FR-009, O-05-1)', () => {
    it('signInWithOAuth and the OAuth callback helpers throw the generic disabled error', async () => {
      await expect(core.signInWithOAuth('google')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      await expect(core.getProfileForOAuthCallback('u-1')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      await expect(core.getUserRolesForOAuthCallback('u-1', 't-1')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(webSession.webSessionLogin).not.toHaveBeenCalled();
    });

    it('the Google SSO page renders no sign-in or setup control', () => {
      render(createElement(GoogleSSOSetup));
      expect(screen.queryAllByRole('button')).toHaveLength(0);
      expect(screen.queryAllByRole('link')).toHaveLength(0);
    });

    it('school-admin social sign-up throws and reports itself unavailable', async () => {
      const { result } = renderHook(() => useSchoolAdminSignup(), {
        wrapper: ({ children }) => createElement(MemoryRouter, null, children),
      });
      expect(result.current.socialSignupAvailable).toBe(false);
      expect(result.current.signupAvailable).toBe(false);
      await expect(result.current.handleSocialSignup('google')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      const event = { preventDefault: vi.fn() } as unknown as FormEvent;
      await expect(result.current.handleSignup(event)).rejects.toThrow(AUTH_OPERATION_DISABLED);
    });
  });

  describe('self-service sign-up (OWNER-IDENTITY-001)', () => {
    it('signUpWithEmail throws the generic disabled error and never signs in', async () => {
      await expect(
        core.signUpWithEmail('a@school.test', 'pw', 'A B', 'A', 'B', 'standalone'),
      ).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(webSession.webSessionLogin).not.toHaveBeenCalled();
    });
  });

  describe('passkey (FR-010)', () => {
    it('useIdentityPasskey is unavailable and setupPasskey throws', async () => {
      const { result } = renderHook(() => useIdentityPasskey(vi.fn()));
      expect(result.current.passkeyAvailable).toBe(false);
      expect(result.current.isPasskeySupported).toBe(false);
      await expect(result.current.setupPasskey()).rejects.toThrow(AUTH_OPERATION_DISABLED);
    });

    it('the onboarding identity step renders no passkey control and no browser password write', () => {
      render(createElement(IdentityStep, { onNext: vi.fn() } as never));
      expect(controlNames().filter((n) => CONTROL_PATTERN.test(n))).toEqual([]);
      expect(screen.queryByText(/passkey/i)).toBeNull();
      expect(document.querySelector('input[type="password"]')).toBeNull();
    });
  });

  describe('impersonation (O-05-2)', () => {
    it('start and end throw; no session can exist; stale state is purged', async () => {
      sessionStorage.setItem('impersonation_token', 'stale');
      sessionStorage.setItem('impersonation_session_id', 's-1');
      await expect(impersonation.startImpersonation('u-2', 'support')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      await expect(impersonation.endImpersonation('s-1')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(sessionStorage.getItem('impersonation_token')).toBeNull();
      expect(impersonation.isImpersonating()).toBe(false);
      expect(impersonation.getImpersonationSessionId()).toBeNull();
      expect(impersonation.IMPERSONATION_AVAILABLE).toBe(false);
    });

    it('no impersonation route is reachable in the portal route tables', () => {
      const paths = [...allPaths(adminRoutes), ...allPaths(sharedRoutes)];
      expect(paths.filter((p) => /imperson/i.test(p))).toEqual([]);
      // The MFA settings route is an enabled ceremony and stays.
      expect(paths).toContain('/security/mfa');
    });

    it('the app header carries no impersonation banner or exit control', () => {
      expect(appHeaderSource).not.toMatch(/Exit Impersonation|Impersonating:|isImpersonating\(|endImpersonation\(/);
    });
  });

  describe('password sign-in reaches only the BFF (FR-002)', () => {
    it('signInWithPassword, getOrCreateSession and the silent helpers use webSessionLogin', async () => {
      webSession.webSessionLogin.mockResolvedValue(PRINCIPAL);
      await expect(core.signInWithPassword('a@school.test', ' pw ')).resolves.toEqual({ user: { id: 'u-1' } });
      expect(webSession.webSessionLogin).toHaveBeenLastCalledWith('a@school.test', ' pw ');
      await expect(core.getOrCreateSession('a@school.test', 'pw')).resolves.toEqual({
        session: null,
        needsEmailConfirmation: false,
      });
      await expect(core.trySignInSilent('a@school.test', 'pw')).resolves.toBe(true);
      await expect(core.trySignInForExistingUser('a@school.test', 'pw')).resolves.toEqual({ success: true, userId: 'u-1' });
      expect(webSession.webSessionLogin).toHaveBeenCalledTimes(4);
    });

    it('a rejected credential is identity-opaque', async () => {
      webSession.webSessionLogin.mockRejectedValue(new Error('provider detail: user not found'));
      await expect(core.signInWithPassword('x@school.test', 'bad')).rejects.toThrow('Invalid email or password');
      await expect(core.trySignInSilent('x@school.test', 'bad')).resolves.toBe(false);
      await expect(core.trySignInForExistingUser('x@school.test', 'bad')).resolves.toEqual({ success: false, userId: null });
    });

    it('getCurrentUser reads the BFF principal', async () => {
      webSession.currentWebSessionPrincipal.mockReturnValue(null);
      webSession.webSessionStatus.mockResolvedValue(PRINCIPAL);
      await expect(core.getCurrentUser()).resolves.toMatchObject({ id: 'u-1' });
      webSession.webSessionStatus.mockResolvedValue(null);
      await expect(core.getCurrentUser()).resolves.toBeNull();
    });
  });
});
