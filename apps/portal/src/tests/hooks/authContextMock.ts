/**
 * Typed AuthContext fixtures for hook tests.
 *
 * Tests describe only the fields they care about; these factories fill the
 * remaining required fields of the current `AuthContextType`, Supabase `User`
 * and `Profile` shapes so the mocks stay in step with the real contract.
 */
import { vi } from 'vitest';
import type { User } from '@supabase/supabase-js';
import type { AuthContextType, Profile } from '@/contexts/auth-types';

export type AuthContextOverrides = Partial<
  Omit<AuthContextType, 'user' | 'profile'>
> & {
  user?: Partial<User> | null;
  profile?: Partial<Profile> | null;
};

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'profile-1',
    tenant_id: null,
    school_id: null,
    full_name: null,
    email: null,
    phone: null,
    avatar_url: null,
    ...overrides,
  };
}

export function makeAuthContext(
  overrides: AuthContextOverrides = {},
): AuthContextType {
  const { user, profile, ...rest } = overrides;
  return {
    user: user ? makeUser(user) : null,
    session: null,
    profile: profile ? makeProfile(profile) : null,
    roles: [],
    isLoading: false,
    signUp: vi.fn(async () => ({ error: null })),
    signIn: vi.fn(async () => ({ error: null })),
    signOut: vi.fn(async () => undefined),
    refreshToken: vi.fn(async () => undefined),
    refreshUserData: vi.fn(async () => undefined),
    hasRole: vi.fn(() => false),
    hasAnyRole: vi.fn(() => false),
    hasPermission: vi.fn(() => false),
    getCurrentTenantId: vi.fn(() => profile?.tenant_id ?? null),
    getCurrentSchoolId: vi.fn(() => profile?.school_id ?? null),
    getCurrentOrganizationId: vi.fn(
      () => profile?.organization_id ?? profile?.school_id ?? null,
    ),
    getCurrentUserRoles: vi.fn(() => rest.roles ?? []),
    ...rest,
  };
}
