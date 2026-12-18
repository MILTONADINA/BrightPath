import { describe, expect, it } from 'vitest';
import { principalRoutes } from '@/routes/principal.routes';
import { sharedRoutes } from '@/routes/shared.routes';
import {
  capabilityOwnersForRoute,
  ROLE_CAPABILITIES,
} from '@/hooks/useCapabilities/capability-route-policy';

const INSTITUTION_PREFIXES = ['/preprimary', '/primary', '/jss', '/secondary'];
const INSTITUTION_OWNERS = ['admin', 'school_admin', 'principal'];
const SHARED_RESOURCE_OWNERS = [
  'admin',
  'school_admin',
  'principal',
  'school_owner',
  'owner',
  'hod',
  'teacher',
  'class_teacher',
];

function registeredProtectedPaths(): string[] {
  return [...principalRoutes, ...sharedRoutes]
    .map((route) => route.path)
    .filter(
      (path): path is string =>
        path === '/resources/shared' ||
        (!!path &&
          INSTITUTION_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`)))
    );
}

describe('institution route capability ownership', () => {
  it('derives all 26 protected paths from the registered route arrays', () => {
    const paths = registeredProtectedPaths();
    expect(paths).toHaveLength(26);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('gives every registered protected route at least one actual capability owner', () => {
    expect(registeredProtectedPaths().length).toBeGreaterThan(0);
    for (const path of registeredProtectedPaths()) {
      expect(capabilityOwnersForRoute(path), `${path} has no capability owner`).not.toEqual([]);
    }
  });

  it.each(INSTITUTION_PREFIXES)(
    'keeps %s owned by school administrators and principals only',
    (root) => {
      expect(capabilityOwnersForRoute(root).sort()).toEqual([...INSTITUTION_OWNERS].sort());
      expect(capabilityOwnersForRoute(`${root}/child-page`).sort()).toEqual(
        [...INSTITUTION_OWNERS].sort()
      );
    }
  );

  it('matches shared-resource owners to the backend list policy', () => {
    expect(capabilityOwnersForRoute('/resources/shared').sort()).toEqual(
      [...SHARED_RESOURCE_OWNERS].sort()
    );
  });

  it('uses explicit segment roots and never a bare-root capability', () => {
    for (const capability of Object.values(ROLE_CAPABILITIES)) {
      expect(capability.routes).not.toContain('/');
    }
    for (const role of INSTITUTION_OWNERS) {
      expect(ROLE_CAPABILITIES[role].routes).toEqual(
        expect.arrayContaining([...INSTITUTION_PREFIXES, '/resources/shared'])
      );
    }
    expect(capabilityOwnersForRoute('/primary-secret')).toEqual([]);
    expect(capabilityOwnersForRoute('/resources/shared-secret')).toEqual([]);
  });
});
