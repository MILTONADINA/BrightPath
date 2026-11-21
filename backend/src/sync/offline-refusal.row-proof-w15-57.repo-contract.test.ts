import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * BP-OFFLINE-STORAGE-ARCHITECTURE-001 FR-029, portal half: the portal has no
 * offline queue, no replay and no stale service worker. The canonical backend
 * receipt mounts only backend/ (INV-VERIFY-010), so this absence is asserted
 * here, in a *.repo-contract.test.ts run on the host by gate [84]
 * (INV-VERIFY-097); the in-mount half of the row stays in
 * offline-refusal.row-proof-w15-57.spec.ts.
 *
 * INV-VERIFY-012: the scan root must exist, so the absence is a measurement of
 * apps/portal rather than of a missing checkout.
 */

const REPO_ROOT = join(__dirname, '../../..');
const PORTAL_SRC = join(REPO_ROOT, 'apps/portal/src');
const FORBIDDEN = [
  'apps/portal/src/lib/offline/queue-manager.ts',
  'apps/portal/src/lib/offline/offline-replay.ts',
  'apps/portal/public/service-worker.js',
];

describe('the portal still holds no offline queue, replay or stale service worker', () => {
  it('FR-029 measures a present portal tree and finds no storage module', () => {
    expect(existsSync(PORTAL_SRC)).toBe(true);
    expect(
      FORBIDDEN.filter((relativePath) =>
        existsSync(join(REPO_ROOT, relativePath)),
      ),
    ).toEqual([]);
  });
});
