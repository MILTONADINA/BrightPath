// INV-VERIFY-024-CLASS: Enumerates every backend production source and asserts none reads or writes the support_elevations table.
import { readdirSync, readFileSync } from 'node:fs';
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
import {
  ATTEMPT,
  COMPLETE_ELEVATION,
  NOW,
} from './support-elevation-fixture.helper';

interface Catalogue {
  operations: { id: string }[];
}

function referencesSupportElevationTable(source: string): boolean {
  return /\bsupport_elevations\b/.test(source);
}

/** Every non-test TypeScript source under `dir`. */
function tsSources(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      tsSources(full, found);
    } else if (
      entry.name.endsWith('.ts') &&
      !entry.name.endsWith('.spec.ts') &&
      !entry.name.endsWith('.test.ts')
    ) {
      found.push(full);
    }
  }
  return found;
}

describe('FR-014 exceptional support access is disabled and has no product operation (LB-06-F09)', () => {
  it.each([
    'SELECT * FROM public.support_elevations',
    'INSERT INTO "support_elevations" VALUES (...)',
    'db.support_elevations.findMany()',
    'db["support_elevations"].create({ data })',
  ])('detects an exceptional-elevation table reference: %s', (source) => {
    expect(referencesSupportElevationTable(source)).toBe(true);
  });

  it('does not mistake the BFF impersonation-log cleanup function for the exceptional-elevation table', () => {
    expect(
      referencesSupportElevationTable(
        'SELECT public.bff_close_support_elevations(session, actor, false)',
      ),
    ).toBe(false);
  });

  it('BP-SUPPORT-EXCEPTIONAL-ACCESS-001 FR-014: the row is compiled disabled', () => {
    expect(SUPPORT_ELEVATION_ENABLED).toBe(false);
  });

  it('BP-SUPPORT-EXCEPTIONAL-ACCESS-001 FR-014: even a complete, approved, unexpired elevation is denied while the row is disabled', () => {
    expect(evaluateSupportElevation(ATTEMPT, COMPLETE_ELEVATION, NOW)).toEqual({
      allowed: false,
      reason: 'ROW_DISABLED',
    });
  });

  it('BP-SUPPORT-EXCEPTIONAL-ACCESS-001 FR-014: support.access.elevate is catalogued DISABLED and granted to nobody', () => {
    const cap = TENANT_ISOLATION_CAPABILITIES.SUPPORT_ACCESS_ELEVATE;
    expect(TENANT_ISOLATION_CAPABILITY_STATE[cap]).toBe('DISABLED');
    expect(grantedTenantIsolationCapabilities()).not.toContain(cap);
  });

  it('BP-SUPPORT-EXCEPTIONAL-ACCESS-001 FR-014: the operation catalogue has no support elevation or exceptional-access route', () => {
    const catalogue = JSON.parse(
      readFileSync(
        resolve(__dirname, '..', '..', 'operation-catalogue.json'),
        'utf8',
      ),
    ) as Catalogue;
    const ids = catalogue.operations.map((operation) => operation.id);
    const offending = ids.filter((id) =>
      /\/support\/elevations|impersonat|exceptional[-_]?access|support[^ ]*elevat/i.test(
        id,
      ),
    );
    expect(offending).toEqual([]);
  });

  it('BP-SUPPORT-EXCEPTIONAL-ACCESS-001 stays disabled with no product operation, so even a complete approved elevation is refused', () => {
    expect(SUPPORT_ELEVATION_ENABLED).toBe(false);
    // A complete, approved, unexpired elevation still cannot be evaluated as
    // allowed: the disabled state is the first decision, not a caller option.
    expect(evaluateSupportElevation(ATTEMPT, COMPLETE_ELEVATION, NOW)).toEqual({
      allowed: false,
      reason: 'ROW_DISABLED',
    });

    // No product code reads or writes the elevations table: the only reference
    // in the backend is the shipped migration. A new writer would have to
    // appear here first.
    const referencing = tsSources(resolve(__dirname, '..')).filter((file) =>
      referencesSupportElevationTable(readFileSync(file, 'utf8')),
    );
    expect(referencing).toEqual([]);

    // The capability is catalogued DISABLED and the operation catalogue has no
    // support-elevation or exceptional-access operation to call.
    expect(
      TENANT_ISOLATION_CAPABILITY_STATE[
        TENANT_ISOLATION_CAPABILITIES.SUPPORT_ACCESS_ELEVATE
      ],
    ).toBe('DISABLED');
    const catalogue = JSON.parse(
      readFileSync(
        resolve(__dirname, '..', '..', 'operation-catalogue.json'),
        'utf8',
      ),
    ) as Catalogue;
    expect(
      catalogue.operations
        .map((operation) => operation.id)
        .filter((id) =>
          /support\/elevations|support[^ ]*elevat|exceptional[-_]?access/i.test(
            id,
          ),
        ),
    ).toEqual([]);
  });

  it('BP-SUPPORT-EXCEPTIONAL-ACCESS-001 FR-014: the only elevation route is the closed self step-up (feature 05 SC-006), not support access', () => {
    // Password+TOTP step-up elevates the caller's own current session for one
    // purpose; it grants no cross-principal or exceptional support access
    // (O-05-2). Any other elevation-shaped route must be reviewed here.
    const ids = JSON.parse(
      readFileSync(
        resolve(__dirname, '..', '..', 'operation-catalogue.json'),
        'utf8',
      ),
    ) as Catalogue;
    expect(
      ids.operations.map((o) => o.id).filter((id) => /elevat/i.test(id)),
    ).toEqual(['backend:POST /api/v1/auth/web-session/elevate']);
  });
});
