import { describe, expect, it } from 'vitest';
import { matchRoutes } from 'react-router-dom';
import { platformRoutes } from '@/routes/platform.routes';

describe('platform tenant routes', () => {
  it('registers tenant details beneath the platform-admin capability tree', () => {
    const paths = platformRoutes.map((route) => route.path).filter(Boolean);

    expect(paths.length).toBeGreaterThan(0);
    expect(paths).toContain('/platform-admin/tenants');
    expect(paths).toContain('/platform-admin/tenants/:id');
    expect(paths).not.toContain('/platform-admin/payment-settings');
    expect(paths).not.toContain('/platform/tenants');
    expect(paths).not.toContain('/platform/tenants/:id');
  });

  const TENANT = '5e1f0001-0000-4000-8000-000000000001';
  /** The path shape of a route pattern: every `:param` segment is one wildcard. */
  const shape = (path: string) => path.replace(/:[^/]+/g, ':');
  const resolved = (url: string) => matchRoutes(platformRoutes, url)?.[0]?.route.path;

  it('BP-SAAS-ACTIVATE-001: a tenant lifecycle URL opens the feature 36 lifecycle screen (activation), never a same-shape route that shadows it', () => {
    expect(resolved(`/platform-admin/tenants/${TENANT}/lifecycle`)).toBe('/platform-admin/tenants/:id/lifecycle');
    const sameShape = platformRoutes.filter(
      (route) => route.path && shape(route.path) === shape('/platform-admin/tenants/:id/lifecycle'),
    );
    expect(sameShape).toHaveLength(1);
    // The feature 14 archive/restore panel keeps its own static path.
    expect(resolved('/platform-admin/tenants/lifecycle')).toBe('/platform-admin/tenants/lifecycle');
  });

  it('BP-TENANT-RESTRICT-001 / BP-TENANT-PROVISION-001 / BP-OPS-SIGNAL-001: each operator screen URL resolves to its own route', () => {
    expect(resolved(`/platform-admin/tenants/${TENANT}/restriction`)).toBe('/platform-admin/tenants/:id/restriction');
    expect(resolved('/platform-admin/tenants/provisioning')).toBe('/platform-admin/tenants/provisioning');
    expect(resolved('/platform-admin/signals')).toBe('/platform-admin/signals');
  });
});
