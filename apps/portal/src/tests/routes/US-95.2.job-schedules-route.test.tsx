import { describe, expect, it, vi } from 'vitest';
import { platformRoutes } from '@/routes/platform.routes';
import { capabilityOwnersForRoute } from '@/hooks/useCapabilities/capability-route-policy';
import { addPlatformOwnerNavItems } from '@/hooks/useRoleNavigation/nav-platform-owner';

describe('US-95.2 operator job schedules route', () => {
  it('US-95.2 mounts /platform/job-schedules among the platform routes', () => {
    const paths = platformRoutes.map((route) => route.path).filter(Boolean);
    expect(paths).toContain('/platform/job-schedules');
  });

  it('US-95.2 the route is a PLATFORM_ADMIN control-plane route only', () => {
    expect(capabilityOwnersForRoute('/platform/job-schedules')).toEqual(['platform_admin']);
  });

  it('US-95.2 the platform nav links the page only when the route is accessible', () => {
    const allowed = vi.fn();
    addPlatformOwnerNavItems(allowed, (route: string) => route === '/platform/job-schedules');
    expect(allowed).toHaveBeenCalledWith(
      expect.objectContaining({ href: '/platform/job-schedules', label: 'Job Schedules' }),
    );

    const denied = vi.fn();
    addPlatformOwnerNavItems(denied, () => false);
    expect(denied).not.toHaveBeenCalledWith(
      expect.objectContaining({ href: '/platform/job-schedules' }),
    );
  });
});
