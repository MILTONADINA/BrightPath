import * as fs from 'fs';
import * as path from 'path';

/**
 * FR-010 (BP-CAND-0041 / SC-002): no feature 21 code path finds, merges or
 * binds a person by contact equality. FR-006 (BP-GLOBAL-AC-005): the portal
 * queues, caches and replays nothing for this feature (online-only).
 */
function walk(
  dir: string,
  accept: (file: string) => boolean,
  out: string[] = [],
): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walk(full, accept, out);
    } else if (accept(full)) {
      out.push(full);
    }
  }
  return out;
}

describe('FR-010 contact is never an identity or merge key', () => {
  const identityDir = __dirname;
  const sources = walk(
    identityDir,
    (f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'),
  );

  it('scans a non-empty set of feature sources', () => {
    expect(sources.length).toBeGreaterThan(5);
  });

  it('no feature 21 query filters by email or phone', () => {
    const offenders: string[] = [];
    const pattern =
      /\bwhere\s*:\s*\{[^}]*\b(email|phone|phone_primary|phone_secondary)\b/s;
    for (const file of sources) {
      if (pattern.test(fs.readFileSync(file, 'utf8')))
        offenders.push(path.basename(file));
    }
    expect(offenders).toEqual([]);
  });

  it('no feature 21 DTO accepts a contact value as party identity', () => {
    const dtoDir = path.join(identityDir, 'dto');
    for (const file of walk(dtoDir, (f) => f.endsWith('.dto.ts'))) {
      const text = fs.readFileSync(file, 'utf8');
      expect(text).not.toMatch(/^\s*(email|phone)[!?]?\s*:/m);
    }
  });
});

describe('FR-006 the portal has no offline queue, cache or replay for feature 21', () => {
  const portalSrc = path.resolve(__dirname, '../../../apps/portal/src');
  const offlineFiles = walk(
    portalSrc,
    (f) =>
      /\.(ts|tsx)$/.test(f) &&
      !/\.test\.tsx?$/.test(f) &&
      /(offline|sync|queue|service-?worker|sw\b|idb|indexeddb)/i.test(f),
  );

  it('no offline/sync/queue module names a feature 21 route', () => {
    const routes =
      /['"`]\/(identity|relationships)\b|\/learners\/[^'"`]*\/relationships|invitations\/accept/;
    const offenders = offlineFiles.filter((f) =>
      routes.test(fs.readFileSync(f, 'utf8')),
    );
    expect(offenders.map((f) => path.relative(portalSrc, f))).toEqual([]);
  });
});
