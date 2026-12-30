/**
 * Gate [32] finding B2: the public-route predicate the terminal-401 handler
 * uses must name only routes the route table actually renders in the PUBLIC
 * layout, and never a route rendered in the protected layout. A drift in
 * either direction would either strand a recovery link again or let a
 * revoked session keep a signed-in view.
 */
import type { ReactElement, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { getPublicRoutes } from '@/routes/public.routes';
import { identityPublicRoutes } from '@/routes/identity.routes';
import {
  PRE_PRINCIPAL_CEREMONY_PATHS, PUBLIC_EXACT_PATHS, PUBLIC_PREFIX_ROUTES, isCeremonyLinkPath, isPublicRoutePath,
} from '@/lib/auth/public-route-paths';

function PublicMarker({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
function ProtectedMarker({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

const table = getPublicRoutes({ publicLayout: PublicMarker, protectedLayout: ProtectedMarker });

function layoutOf(path: string): unknown {
  const route = table.find((candidate) => candidate.path === path);
  expect(route, `route ${path} exists in public.routes.tsx`).toBeDefined();
  return (route?.element as ReactElement | undefined)?.type;
}

describe('public route paths (terminal-401 exemption)', () => {
  it.each([...PUBLIC_EXACT_PATHS])('%s is rendered in the public layout', (path) => {
    expect(layoutOf(path)).toBe(PublicMarker);
    expect(isPublicRoutePath(path)).toBe(true);
  });

  it.each(PUBLIC_PREFIX_ROUTES.map(({ route, prefix }) => [route, prefix]))(
    '%s is rendered in the public layout and matched by its prefix',
    (route, prefix) => {
      expect(layoutOf(route)).toBe(PublicMarker);
      expect(isPublicRoutePath(`${prefix}abc123`)).toBe(true);
      // The bare prefix is public only when its parent is itself an exact public route.
      expect(isPublicRoutePath(prefix)).toBe(PUBLIC_EXACT_PATHS.includes(prefix.replace(/\/$/, '')));
    },
  );

  it('names exactly the pre-principal ceremony routes mounted outside both layouts (US-21.3)', () => {
    const mounted = identityPublicRoutes.map((route) => route.path ?? '').sort();
    expect(mounted.length).toBeGreaterThan(0);
    expect([...PRE_PRINCIPAL_CEREMONY_PATHS].sort()).toEqual(mounted);
    for (const path of PRE_PRINCIPAL_CEREMONY_PATHS) {
      expect(table.some((route) => route.path === path), `${path} is not also a layout route`).toBe(false);
      expect(isPublicRoutePath(path), path).toBe(true);
      expect(isCeremonyLinkPath(path), path).toBe(true);
      expect(isPublicRoutePath(`${path}/`), `${path}/`).toBe(true);
    }
    for (const path of ['/identity/accept/x', '/identity/acceptance', '/identity/account', '/identity', '/Identity/Accept', '//identity/accept']) {
      expect(isPublicRoutePath(path), path).toBe(false);
      expect(isCeremonyLinkPath(path), path).toBe(false);
    }
  });

  it('never exempts a route rendered in the protected layout', () => {
    const protectedPaths = table
      .filter((route) => (route.element as ReactElement | undefined)?.type === ProtectedMarker)
      .map((route) => route.path ?? '');
    expect(protectedPaths.length).toBeGreaterThan(0);
    for (const path of protectedPaths) {
      expect(isPublicRoutePath(path.replace(/\/\*$/, '/x')), path).toBe(false);
    }
  });

  it('does not exempt signed-in or mid-sign-in pages', () => {
    for (const path of ['/dashboard', '/admin/dashboard', '/parent/home', '/auth/mfa', '/auth/callback', '/setup', '/setup-required', '/onboarding/welcome', '/unknown-page']) {
      expect(isPublicRoutePath(path), path).toBe(false);
    }
  });

  it('ignores a trailing slash but not a lookalike prefix', () => {
    expect(isPublicRoutePath('/reset-password/')).toBe(true);
    expect(isPublicRoutePath('/reset-password-admin')).toBe(false);
    expect(isPublicRoutePath('/authx')).toBe(false);
  });
  it('fails safe (not public) for lookalike, doubled, upper-case and encoded paths', () => {
    for (const path of [
      '/auth/mfa', '/auth/callback', '/acceptance', '//auth', '//reset-password', '/RESET-PASSWORD',
      '/Auth', '/%61uth', '/reset-password%2F..%2Fadmin', '/reset-password/x', '/help/x',
      '/accept-invitation-admin', '/verify-certificate', '/verify-certificate/',
    ]) {
      expect(isPublicRoutePath(path), path).toBe(false);
    }
  });

  it('keeps the visitor only on single-use link routes, each of which is public', () => {
    for (const path of ['/auth', '/auth/recovery', '/auth/setup', '/reset-password', '/accept', '/accept-invitation', '/accept-invitation/abc', '/reset-password/']) {
      expect(isCeremonyLinkPath(path), path).toBe(true);
      expect(isPublicRoutePath(path), path).toBe(true);
    }
    for (const path of ['/', '/help', '/privacy', '/terms', '/contact', '/security-info', '/forbidden', '/verify-certificate/abc', '/dashboard', '/auth/mfa']) {
      expect(isCeremonyLinkPath(path), path).toBe(false);
    }
  });
});
