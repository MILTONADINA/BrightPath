import * as fs from 'fs';
import * as path from 'path';
import { walk } from './identity-source-walk.helper';

/**
 * FR-006 (BP-GLOBAL-AC-005) repository half: the portal queues, caches and
 * replays nothing for feature 21 identity, so no offline/sync/queue module in
 * apps/portal/src may name an identity or relationship route.
 *
 * The canonical backend receipt mounts only backend/ (INV-VERIFY-010), so this
 * scan lives here, in a *.repo-contract.test.ts run on the host by gate [84].
 * walk() throws on an absent root, so a missing portal tree cannot pass
 * vacuously (INV-VERIFY-096).
 */

const REPO_ROOT = path.resolve(__dirname, '../../..');
const PORTAL_SRC = path.join(REPO_ROOT, 'apps/portal/src');

describe('FR-006 the portal has no offline queue, cache or replay for feature 21', () => {
  const offlineFiles = walk(
    PORTAL_SRC,
    (f) =>
      /\.(ts|tsx)$/.test(f) &&
      !/\.test\.tsx?$/.test(f) &&
      /(offline|sync|queue|service-?worker|sw\b|idb|indexeddb)/i.test(f),
  );

  it('measures a non-empty portal offline surface', () => {
    expect(offlineFiles.length).toBeGreaterThan(0);
  });

  it('no offline/sync/queue module names a feature 21 route', () => {
    const routes =
      /['"`]\/(identity|relationships)\b|\/learners\/[^'"`]*\/relationships|invitations\/accept/;
    const offenders = offlineFiles.filter((f) =>
      routes.test(fs.readFileSync(f, 'utf8')),
    );
    expect(offenders.map((f) => path.relative(PORTAL_SRC, f))).toEqual([]);
  });
});
