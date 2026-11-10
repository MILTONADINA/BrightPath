import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

/**
 * FR-014 / FR-013 / US-37.5 (BP-SUPPORT-EXCEPTIONAL-ACCESS-001).
 *
 * In FIRST_SCHOOL_PORTAL_V1 the exceptional support elevation is disabled and
 * has no product operation (LB-06-F09). Absence must be proven, not assumed:
 * no source file exposes the elevation route or capability, and no migration
 * creates the support_elevations table. The detector is shown to be live by
 * planting a route in a fixture tree, so an always-empty scan cannot pass.
 */

const ELEVATION_SURFACES: RegExp[] = [
  /support\/elevations/i,
  /support_elevations/i,
  /support\.access\.elevate/i,
  // Controller and route split across decorators: @Controller('support') + @Post('elevations').
  /@Controller\(\s*['"`]\/?support['"`]\s*\)/,
  /@(Get|Post|Put|Patch|Delete)\(\s*['"`]\/?elevations?['"`]\s*\)/i,
];

const BACKEND_SRC = path.resolve(__dirname, '..');
const MIGRATIONS = path.resolve(__dirname, '../../../supabase/migrations');

function listFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') continue;
      listFiles(full, out);
    } else if (
      /\.(ts|sql)$/.test(entry.name) &&
      !/\.spec\.ts$/.test(entry.name)
    ) {
      out.push(full);
    }
  }
  return out;
}

/** Every non-spec source or migration file that names an elevation surface. */
function findElevationSurfaces(roots: string[]): string[] {
  const hits: string[] = [];
  for (const root of roots) {
    for (const file of listFiles(root)) {
      const text = fs.readFileSync(file, 'utf8');
      if (ELEVATION_SURFACES.some((re) => re.test(text))) hits.push(file);
    }
  }
  return hits;
}

describe('FR-014 / FR-013 / US-37.5: support elevation is disabled and denied (BP-SUPPORT-EXCEPTIONAL-ACCESS-001)', () => {
  it('FR-014: no backend source file exposes a support elevation operation', () => {
    expect(findElevationSurfaces([BACKEND_SRC])).toEqual([]);
  });

  it('FR-014: no migration creates the support_elevations table', () => {
    expect(findElevationSurfaces([MIGRATIONS])).toEqual([]);
  });

  it('FR-013: the detector is live; a planted POST /support/elevations route is found', () => {
    const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'fr-013-elevation-'));
    try {
      fs.writeFileSync(
        path.join(fixture, 'support.controller.ts'),
        "@Post('support/elevations') elevate() {}\n",
      );
      expect(findElevationSurfaces([fixture])).toEqual([
        path.join(fixture, 'support.controller.ts'),
      ]);
    } finally {
      fs.rmSync(fixture, { recursive: true, force: true });
    }
  });

  it('US-37.5: the operator audit search cannot reach school content, so no elevation is needed for it', async () => {
    const { buildAuditSearchWhere } = await import('./audit-search.service');
    const { AuditSearchQueryDto } =
      await import('./dto/audit-search-query.dto');
    const query = Object.assign(new AuditSearchQueryDto(), {
      entity_type: 'Assessment',
    });
    const where = buildAuditSearchWhere(
      { tenantId: null, operator: true, schoolIds: [] },
      query,
    );
    // An operator filter on school content matches nothing: an empty IN list.
    expect(where.resource_type).toEqual({ in: [] });
  });
});
