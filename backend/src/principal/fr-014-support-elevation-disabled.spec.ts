import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  SUPPORT_ELEVATION_ENABLED,
  evaluateSupportElevation,
} from './support-elevation-policy.helper';
import {
  TENANT_ISOLATION_CAPABILITIES,
  TENANT_ISOLATION_CAPABILITY_STATE,
  grantedTenantIsolationCapabilities,
} from '../common/capabilities/tenant-isolation.capabilities';
import { ATTEMPT, COMPLETE_ELEVATION, NOW } from './support-elevation-fixture.helper';

interface Catalogue {
  operations: { id: string }[];
}

describe('FR-014 exceptional support access is disabled and has no product operation (LB-06-F09)', () => {
  it('FR-014: the row is compiled disabled', () => {
    expect(SUPPORT_ELEVATION_ENABLED).toBe(false);
  });

  it('FR-014: even a complete, approved, unexpired elevation is denied while the row is disabled', () => {
    expect(evaluateSupportElevation(ATTEMPT, COMPLETE_ELEVATION, NOW)).toEqual({
      allowed: false,
      reason: 'ROW_DISABLED',
    });
  });

  it('FR-014: support.access.elevate is catalogued DISABLED and granted to nobody', () => {
    const cap = TENANT_ISOLATION_CAPABILITIES.SUPPORT_ACCESS_ELEVATE;
    expect(TENANT_ISOLATION_CAPABILITY_STATE[cap]).toBe('DISABLED');
    expect(grantedTenantIsolationCapabilities()).not.toContain(cap);
  });

  it('FR-014: the operation catalogue has no support elevation or exceptional-access route', () => {
    const catalogue = JSON.parse(
      readFileSync(resolve(__dirname, '..', '..', 'operation-catalogue.json'), 'utf8'),
    ) as Catalogue;
    const ids = catalogue.operations.map((operation) => operation.id);
    const offending = ids.filter((id) =>
      /\/support\/elevations|impersonat|exceptional[-_]?access|support[^ ]*elevat/i.test(id),
    );
    expect(offending).toEqual([]);
  });

  it('FR-014: the only elevation route is the closed self step-up (feature 05 SC-006), not support access', () => {
    // Password+TOTP step-up elevates the caller's own current session for one
    // purpose; it grants no cross-principal or exceptional support access
    // (O-05-2). Any other elevation-shaped route must be reviewed here.
    const ids = JSON.parse(
      readFileSync(resolve(__dirname, '..', '..', 'operation-catalogue.json'), 'utf8'),
    ) as Catalogue;
    expect(ids.operations.map((o) => o.id).filter((id) => /elevat/i.test(id))).toEqual([
      'backend:POST /api/v1/auth/web-session/elevate',
    ]);
  });
});
