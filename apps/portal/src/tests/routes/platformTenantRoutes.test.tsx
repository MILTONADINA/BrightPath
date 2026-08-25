import { describe, expect, it } from 'vitest';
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
});
