/**
 * INV-CONTRACT-027 / INV-TRUTH-003 — the router and hand-written client must
 * expose only platform operations with a supported effect. Legacy API-key
 * inventory/revocation remains explicit; future operations stay unpublished.
 */
import { describe, expect, it } from 'vitest';
import type { RouteObject } from 'react-router-dom';
import { adminRoutes } from '@/routes/admin.routes';
import { platformRoutes } from '@/routes/platform.routes';
import { capabilityOwnersForRoute } from '@/hooks/useCapabilities/capability-route-policy';
import * as platformApi from '@/lib/api/platform';
import * as sessionsApi from '@/lib/api/sessions';

function paths(routes: RouteObject[]): string[] {
  return routes.flatMap((route) => [
    ...(typeof route.path === 'string' ? [route.path] : []),
    ...paths(route.children ?? []),
  ]);
}

describe('published platform capability boundary', () => {
  it('does not register unsupported operational consoles', () => {
    const registered = [...paths(adminRoutes), ...paths(platformRoutes)];

    expect(registered).not.toContain('/admin/rate-limits');
    expect(registered).not.toContain('/platform-admin/rate-limits');
    expect(registered).not.toContain('/platform-admin/maintenance');
    expect(registered).not.toContain('/platform-admin/deployments');
  });

  it('retains only honest API-key diagnostics and tenant cleanup routes', () => {
    expect(paths(adminRoutes)).toContain('/admin/api-keys');
    expect(paths(platformRoutes)).toContain('/platform-admin/api-keys');
    expect(capabilityOwnersForRoute('/admin/api-keys')).toEqual(
      expect.arrayContaining(['admin', 'school_admin']),
    );
  });

  it('does not export clients for unpublished operations', () => {
    for (const name of [
      'saveApiKeys',
      'fetchMaintenanceConfig',
      'saveMaintenanceConfig',
      'fetchPlatformMaintenanceMode',
      'updatePlatformMaintenanceMode',
      'fetchRateLimitConfigs',
      'updateRateLimitConfig',
      'fetchRateLimitConfigsList',
      'updateRateLimitConfigById',
    ]) {
      expect(platformApi).not.toHaveProperty(name);
    }
    expect(sessionsApi).not.toHaveProperty('createAPIKey');
  });
});
