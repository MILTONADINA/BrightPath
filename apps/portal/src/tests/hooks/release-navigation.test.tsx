/**
 * INV-AUTHZ-034 — navigation is a projection of the active release.
 *
 * Uses the REAL useCapabilities and useRoleNavigation, with only the release
 * admission injected, so these cases prove the composition: role AND release
 * for a route, and the sidebar listing exactly the admitted items. Each denying
 * case differs from an admitting one by a single fact.
 */
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  roles: [{ role: 'admin' }] as { role: string }[],
  admission: null as unknown,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', email: 'a@example.test', tenant_id: 't1' },
    roles: state.roles,
    hasRole: (role: string) => state.roles.some((r) => r.role === role),
    hasAnyRole: (roles: string[]) => state.roles.some((r) => roles.includes(r.role)),
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({ subscription: null, hasFeature: async () => true }),
}));
vi.mock('@/lib/api/hod', () => ({ fetchHodCapabilities: vi.fn().mockResolvedValue({ verifyGrades: false }) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));
vi.mock('@/hooks/useReleaseAdmission', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useReleaseAdmission')>();
  return { ...actual, useReleaseAdmission: () => state.admission };
});

import { useCapabilities } from '@/hooks/useCapabilities';
import { useRoleNavigation } from '@/hooks/useRoleNavigation';
import {
  INACTIVE_RELEASE_ADMISSION,
  buildReleaseAdmission,
  type ReleaseAdmission,
} from '@/hooks/useReleaseAdmission';
import type { ReleaseModule } from '@/lib/release/release-modules';

const MODULES: readonly ReleaseModule[] = [
  { id: 'admin-home', routes: ['/admin/dashboard'], operations: ['http.Admin.home'] },
  { id: 'users', routes: ['/admin/users-roles'], operations: ['http.Users.list'] },
  { id: 'subjects', routes: ['/admin/subjects'], operations: ['http.Subjects.list', 'http.Subjects.show'] },
];
const SHELL = ['/help'];

const ready = (...ops: string[]): ReleaseAdmission =>
  buildReleaseAdmission({
    status: 'ready',
    result: { kind: 'PROFILE_SELECTED', operations: new Set(ops), manifestDigest: 'sha256:a', generation: 1 },
    modules: MODULES,
    shellRoutes: SHELL,
  });
const unready = (status: 'loading' | 'nothing' | 'error' | 'idle'): ReleaseAdmission =>
  buildReleaseAdmission({ status, modules: MODULES, shellRoutes: SHELL });

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
const nav = () => renderHook(() => useRoleNavigation(), { wrapper }).result.current.navigationItems.map((i) => i.href);
const caps = () => renderHook(() => useCapabilities(), { wrapper }).result.current;

beforeEach(() => {
  state.roles = [{ role: 'admin' }];
  state.admission = INACTIVE_RELEASE_ADMISSION;
});

describe('useCapabilities.canAccessRoute', () => {
  it('is the role check alone while profile-driven navigation is off', () => {
    const { canAccessRoute } = caps();
    expect(canAccessRoute('/admin/users-roles')).toBe(true);
    expect(canAccessRoute('/platform-admin/tenants')).toBe(false);
  });

  it('requires the role AND the release', () => {
    state.admission = ready('http.Admin.home', 'http.Users.list');
    const { canAccessRoute } = caps();
    expect(canAccessRoute('/admin/users-roles')).toBe(true);
    // role allows it, the release does not admit it
    expect(canAccessRoute('/admin/subjects')).toBe(false);
    // the release admits a module the role does not own
    state.roles = [{ role: 'teacher' }];
    expect(caps().canAccessRoute('/admin/users-roles')).toBe(false);
  });

  it('denies a role-allowed route while discovery loads, fails, refuses or has no user', () => {
    for (const status of ['loading', 'error', 'nothing', 'idle'] as const) {
      state.admission = unready(status);
      expect(caps().canAccessRoute('/admin/users-roles')).toBe(false);
    }
  });

  it('reports a loading release as capabilities still loading, and only then', () => {
    state.admission = unready('loading');
    expect(caps().isCapabilityLoading).toBe(true);
    for (const admission of [INACTIVE_RELEASE_ADMISSION, ready('http.Users.list'), unready('error'), unready('nothing')]) {
      state.admission = admission;
      expect(caps().isCapabilityLoading).toBe(false);
    }
  });
});

describe('the sidebar', () => {
  it('lists the normal admin items while profile-driven navigation is off', () => {
    const hrefs = nav();
    expect(hrefs).toEqual(expect.arrayContaining(['/admin/dashboard', '/admin/users-roles', '/admin/subjects', '/students']));
    expect(hrefs.length).toBeGreaterThan(10);
  });

  it('lists exactly the items the release admits, even though the group gate admits more', () => {
    state.admission = ready('http.Admin.home', 'http.Users.list');
    expect(nav()).toEqual(['/admin/dashboard', '/admin/users-roles']);
  });

  it('drops an item when ONE of its operations is missing, and shows it when both are enabled', () => {
    state.admission = ready('http.Admin.home', 'http.Subjects.list');
    expect(nav()).toEqual(['/admin/dashboard']);
    state.admission = ready('http.Admin.home', 'http.Subjects.list', 'http.Subjects.show');
    expect(nav()).toEqual(['/admin/dashboard', '/admin/subjects']);
  });

  it('lists an admitted module whether or not the role\'s dashboard is also admitted', () => {
    state.admission = ready('http.Users.list', 'http.Subjects.list', 'http.Subjects.show');
    expect(nav()).toEqual(['/admin/users-roles', '/admin/subjects']);
  });

  it('is empty, not unfiltered, while discovery loads, fails, refuses or has no user', () => {
    for (const status of ['loading', 'error', 'nothing', 'idle'] as const) {
      state.admission = unready(status);
      expect(nav()).toEqual([]);
    }
  });

  it('never lists an item the role does not own, whatever the release admits', () => {
    state.roles = [{ role: 'teacher' }];
    state.admission = ready('http.Admin.home', 'http.Users.list');
    expect(nav()).not.toContain('/admin/users-roles');
    expect(nav()).not.toContain('/admin/dashboard');
  });
});
