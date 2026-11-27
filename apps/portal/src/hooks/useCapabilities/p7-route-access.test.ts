/**
 * P7 staging journey route access (docs/release/P7_ROUTE_ACCESS_FINDINGS.md).
 * Presentation only: the backend authorizes every call. Each case pins which
 * role label the portal route table lets open a P7 journey screen, against the
 * owning feature spec. Undecided grants stay deny-by-default (NOT_PROVEN).
 */
import { describe, expect, it } from 'vitest';
import { capabilityOwnersForRoute } from './capability-route-policy';

const owners = (path: string) => capabilityOwnersForRoute(path);
const owns = (role: string, path: string) => owners(path).includes(role);

describe('P7 route access: transport (feature 38)', () => {
  it('BP-TRANSPORT-ROUTE-001: a driver label does not open the officer route, fleet, custody or transport management screens', () => {
    // Feature 38 Data Ownership "Read scope": drivers/attendants read only their assigned trip manifest,
    // and the portal Transport section is absent unless the capability is held.
    for (const path of ['/transport', '/transport/routes', '/transport/fleet', '/transport/custody']) {
      expect(owns('driver', path)).toBe(false);
    }
    // The driver keeps the screen it already had.
    expect(owns('driver', '/transport/dashboard')).toBe(true);
  });

  it('NOT_PROVEN: BP-TRANSPORT-ROUTE-001 transport.route.publish has no grant source (OWNER-GRANT-001 list A has no transport row); no label opens route management or custody oversight', () => {
    expect(owners('/transport/routes')).toEqual([]);
    expect(owners('/transport/custody')).toEqual([]);
    expect(owns('admin', '/transport/routes')).toBe(false);
  });
});

describe('P7 route access: assets, ICT, alumni, billing, commercial offers', () => {
  it('NOT_PROVEN: BP-BLUEPRINT-0758-001 asset stage capabilities are working labels with no grant source; no label opens the asset journeys workspace', () => {
    expect(owners('/admin/asset-journeys')).toEqual([]);
    // The stock item read under the existing inventory screen stays as it is.
    expect(owns('admin', '/admin/inventory/stock/item-1')).toBe(true);
  });

  it('NOT_PROVEN: BP-ICT-SUPPORT-TICKET-001 feature 20 FR-005 leaves the ICT rows disabled and no role label may enable them; no label opens /it/dashboard', () => {
    expect(owners('/it/dashboard')).toEqual([]);
  });

  it('the route table admits the school administrator label to the alumni manager, alumni dashboard and billing alias target', () => {
    for (const path of ['/alumni', '/alumni/dashboard', '/settings/billing', '/finance/subscription-billing']) {
      expect(owns('admin', path)).toBe(true);
    }
  });

  it('feature 36 BP-SAAS-CATALOG-001: only the platform label opens the commercial offers console', () => {
    expect(owners('/platform-admin/commercial-offers')).toEqual(['platform_admin']);
  });
});
