import {
  OPERATION_CLASSES,
  validateCatalogueEntry,
} from '../common/release-operation-catalogue.helper';
import { LEGACY_GENERIC_SYNC_OPERATION_IDS } from '../common/graph-typed-offline-policy-helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import { catalogueDigest } from './release-catalogue.tokens';

/**
 * FR-007 (BP-RELEASE-OPERATIONS-001): a closed, versioned catalogue gives
 * every executable operation ONE immutable catalogue_operation_id mapped to
 * its artifact member, requirement, acceptance criteria, scope, dependencies,
 * data class, idempotency/effect class, gates, audit policy, signals,
 * recovery path and authorization contract.
 */

/** Pinned id -> binding map: renaming or re-pointing an id must fail here. */
const PINNED: Record<string, string> = {
  'meta.health.liveness': 'GET /api/v1/health',
  'meta.health.readiness': 'GET /api/v1/health/detailed',
  'meta.version_policy.check': 'GET /api/v1/app/version-check',
  'public.lead.contact_submit': 'POST /api/v1/contact',
  'auth.bff.web_session_login': 'POST /api/v1/auth/web-session/login',
  'auth.bff.web_session_status': 'GET /api/v1/auth/web-session/status',
  'auth.bff.web_session_refresh': 'POST /api/v1/auth/web-session/refresh',
  'auth.bff.web_session_logout': 'POST /api/v1/auth/web-session/logout',
  'auth.oauth.provider_callback': 'POST /api/v1/auth/oauth/callback',
  'release.control.admit_manifest': 'POST /api/v1/release-control/admissions',
  'release.control.activate_manifest': 'POST /api/v1/release-control/activations',
  'release.control.rollback_manifest': 'POST /api/v1/release-control/rollbacks',
  'release.control.emergency_disable': 'POST /api/v1/release-control/emergency-disable',
  'release.control.list_receipts': 'GET /api/v1/release-control/receipts',
  'sync.reconciliation.conflict_read': 'GET /api/v1/sync/conflicts/:table/:id',
  'legacy.sync.table_push': 'POST /api/v1/sync/:table',
  'legacy.sync.record_create': 'POST /api/v1/sync/record/:table',
  'legacy.sync.record_update': 'PATCH /api/v1/sync/record/:table/:id',
  'legacy.sync.record_delete': 'DELETE /api/v1/sync/record/:table/:id',
  'legacy.sync.offline_pack': 'POST /api/v1/sync/offline-pack',
};

describe('FR-007 closed, versioned operation catalogue', () => {
  it('FR-007 every entry carries the full metadata and authorization contract', () => {
    for (const entry of RELEASE_CATALOGUE_ENTRIES) {
      expect({ id: entry.catalogue_operation_id, findings: validateCatalogueEntry(entry) }).toEqual({
        id: entry.catalogue_operation_id,
        findings: [],
      });
    }
  });

  it('FR-007 catalogue_operation_id values are immutable and one per binding', () => {
    const actual = Object.fromEntries(RELEASE_CATALOGUE_ENTRIES.map((e) => [e.catalogue_operation_id, e.binding]));
    expect(actual).toEqual(PINNED);
    expect(new Set(RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding)).size).toBe(RELEASE_CATALOGUE_ENTRIES.length);
  });

  it('FR-007 every entry names a known operation class and one exact binding', () => {
    for (const entry of RELEASE_CATALOGUE_ENTRIES) {
      expect(OPERATION_CLASSES).toContain(entry.operation_class);
      expect(entry.binding).toMatch(/^(GET|POST|PUT|PATCH|DELETE) \/api\/v1\/[^*]*[^/]$/);
    }
  });

  it('FR-007 generic sync is catalogued under the legacy ids the FR-010 gate uses, as GENERIC_SYNC', () => {
    const legacyIds = new Set(Object.values(LEGACY_GENERIC_SYNC_OPERATION_IDS));
    const generic = RELEASE_CATALOGUE_ENTRIES.filter((e) => e.operation_class === 'GENERIC_SYNC');
    expect(new Set(generic.map((e) => e.catalogue_operation_id))).toEqual(legacyIds);
  });

  it('FR-007 every effectful entry declares intent idempotency and a finite effect graph', () => {
    for (const entry of RELEASE_CATALOGUE_ENTRIES) {
      if (entry.effect_class !== 'NONE') expect(entry.idempotency).toBe('INTENT_ID');
      if (entry.effect_class === 'BOUNDED_GRAPH') expect(entry.effect_bound).toBeGreaterThan(0);
    }
  });

  it('FR-007 the catalogue digest is deterministic and order-independent', () => {
    const reversed = [...RELEASE_CATALOGUE_ENTRIES].reverse();
    expect(catalogueDigest(reversed)).toBe(catalogueDigest(RELEASE_CATALOGUE_ENTRIES));
    expect(catalogueDigest(RELEASE_CATALOGUE_ENTRIES)).toMatch(/^sha256:[0-9a-f]{64}$/);
    const changed = RELEASE_CATALOGUE_ENTRIES.map((e, i) => (i === 0 ? { ...e, purpose: 'other' } : e));
    expect(catalogueDigest(changed)).not.toBe(catalogueDigest(RELEASE_CATALOGUE_ENTRIES));
  });
});
