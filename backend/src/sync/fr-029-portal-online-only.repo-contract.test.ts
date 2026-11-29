import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as policy from '../common/graph-api-sync-policy-helper';
import {
  SYNC_OFFLINE_RELEASE_PROFILE,
  type SyncOfflineProfile,
} from './sync-offline-profile';

/**
 * Feature 57 FR-029 (features/feature-57-api-sync.md): the portal is online-only
 * in `FIRST_SCHOOL_PORTAL_V1`, the generic portal offline queue and the stale
 * service worker are disabled and purged before activation, every
 * `BP-OFFLINE-*` row is disabled, and the server refuses offline operations that
 * the signed profile does not list.
 *
 * Measured here: the portal holds no offline queue, replay or service-worker
 * file; the profile does not admit the offline rows; the server refuses an
 * operation the profile omits and refuses every operation on the portal
 * surface. The two halves this file cannot reach are proven where they run:
 * the signature is on the ADR-007 profile manifest, verified by the real gate
 * in offline-signed-profile-refusal.row-proof-57.spec.ts (an unlisted,
 * unsigned, re-signed-elsewhere or column-widened listing enables no offline
 * route); purging queues, workers and caches already on a user's browser runs
 * at every portal start-up and is proven by
 * apps/portal/src/tests/features/feature-57/FR-029.portal-offline-purge.test.ts.
 *
 * The portal tree and the profile document are outside the canonical backend
 * mount, so this lives in a *.repo-contract.test.ts run by gate [84]
 * (INV-VERIFY-097).
 */

const REPO_ROOT = join(__dirname, '../../..');
const PORTAL_SRC = join(REPO_ROOT, 'apps/portal/src');
const PROFILE = join(
  REPO_ROOT,
  'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md',
);

const ROW_IDS = [
  'BP-OFFLINE-APPROVAL-DRAFT-001',
  'BP-OFFLINE-CONFLICT-001',
  'BP-OFFLINE-DOCUMENT-CUSTODY-001',
  'BP-OFFLINE-FOREGROUND-RECOVERY-001',
  'BP-OFFLINE-INTENT-001',
  'BP-OFFLINE-JOURNEY-ADMISSION-001',
  'BP-OFFLINE-PRELOAD-001',
  'BP-OFFLINE-PULL-001',
  'BP-OFFLINE-REPAIR-001',
  'BP-OFFLINE-SEND-001',
  'BP-OFFLINE-STATUS-UX-001',
  'BP-OFFLINE-STORAGE-ARCHITECTURE-001',
  'BP-OFFLINE-UNSUPPORTED-TRANSPORT-001',
  'BP-OFFLINE-VERIFICATION-001',
] as const;

const ATOMIC_DISABLED = [
  'BP-OFFLINE-PRELOAD-001',
  'BP-OFFLINE-INTENT-001',
  'BP-OFFLINE-PULL-001',
  'BP-OFFLINE-SEND-001',
  'BP-OFFLINE-CONFLICT-001',
  'BP-OFFLINE-REPAIR-001',
] as const;

const FORBIDDEN_PORTAL_FILES = [
  'lib/offline/queue-manager.ts',
  'lib/offline/offline-replay.ts',
  'lib/offline/useOffline.ts',
];

describe('feature 57 FR-029 portal online-only', () => {
  it('BP-OFFLINE-APPROVAL-DRAFT-001 BP-OFFLINE-CONFLICT-001 BP-OFFLINE-DOCUMENT-CUSTODY-001 BP-OFFLINE-FOREGROUND-RECOVERY-001 BP-OFFLINE-INTENT-001 BP-OFFLINE-JOURNEY-ADMISSION-001 BP-OFFLINE-PRELOAD-001 BP-OFFLINE-PULL-001 BP-OFFLINE-REPAIR-001 BP-OFFLINE-SEND-001 BP-OFFLINE-STATUS-UX-001 BP-OFFLINE-STORAGE-ARCHITECTURE-001 BP-OFFLINE-UNSUPPORTED-TRANSPORT-001 BP-OFFLINE-VERIFICATION-001 FR-029: the portal holds no offline queue/replay/service worker, the profile disables the six atomic offline rows, and the server refuses an unlisted operation', () => {
    // The scan root must exist, so absence is a measurement of the portal tree.
    expect(existsSync(PORTAL_SRC)).toBe(true);
    expect(
      FORBIDDEN_PORTAL_FILES.filter((relative) =>
        existsSync(join(PORTAL_SRC, relative)),
      ),
    ).toEqual([]);

    // The profile's disabled list C carries the six atomic offline rows...
    const profile = readFileSync(PROFILE, 'utf8');
    const disabled = profile.slice(
      profile.indexOf('### C. Disabled in this profile'),
      profile.indexOf('### Control prerequisites'),
    );
    expect(disabled.length).toBeGreaterThan(0);
    for (const id of ATOMIC_DISABLED) {
      expect({ id, disabled: disabled.includes(id) }).toEqual({
        id,
        disabled: true,
      });
    }
    // ...and no enabled section admits an offline row: the eight control
    // prerequisites are not admitted anywhere in the profile.
    const enabled = profile.slice(
      0,
      profile.indexOf('### C. Disabled in this profile'),
    );
    expect(enabled.includes('BP-OFFLINE')).toBe(false);
    expect(
      ROW_IDS.filter(
        (id) => !ATOMIC_DISABLED.includes(id as never) && profile.includes(id),
      ),
    ).toEqual([]);

    // The running server refuses the operations the profile does not list, and
    // refuses every operation on the portal surface (LB-18).
    const unlisted: SyncOfflineProfile = {
      ...SYNC_OFFLINE_RELEASE_PROFILE,
      operations: [],
    };
    expect(
      policy.admitOfflineOperation('attendance_records.upsert', 'native', {
        profile: unlisted,
      }),
    ).toMatchObject({ admitted: false, reason: 'NOT_LISTED' });
    expect(
      policy.evaluateQueueRequest(
        {
          operation_id: 'attendance_records.upsert',
          intent_id: '33333333-3333-4333-8333-333333333333',
          idempotency_key: 'fr029-0001',
          semantic_digest: 'digest',
          sequence: 1,
          dependencies: [],
          record_id: '11111111-1111-4111-8111-111111111111',
          payload: {},
        },
        'portal',
      ),
    ).toMatchObject({
      outcome: 'REFUSED',
      saved: false,
      reason: 'SURFACE_NOT_ADMITTED',
    });
    // The in-repo allowlist carries no signature of its own: the signature is
    // on the ADR-007 profile manifest that binds the build shipping it.
    expect(Object.keys(SYNC_OFFLINE_RELEASE_PROFILE).sort()).toEqual([
      'datasets',
      'operations',
      'profile_id',
      'profile_version',
    ]);
  });
});
