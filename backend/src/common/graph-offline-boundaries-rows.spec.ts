import {
  FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY as V1,
  OfflineBoundaryProfile,
  marketingWorkerAllowed,
  mayMarketingCache,
  mayPortalPersist,
  portalReplayAllowed,
  portalStoreKey,
} from './graph-offline-boundaries-policy.helper';
import {
  nativeMayQueue,
  nativeOfflineOperationIds,
  nativeOperationState,
  pwaCacheViolations,
  pwaPartitionViolations,
  pwaRegistrationAllowed,
  pwaReplayViolations,
} from './graph-offline-boundaries-journeys.helper';
import {
  assertSyncReplayAdmitted,
  assertSyncOfflinePackAdmitted,
} from '../sync/sync-offline-admission.helper';

const ASSET = '/_next/static/chunks/app/page-1a2b3c4d5e6f7a8b.js';
const manifest: OfflineBoundaryProfile = {
  ...V1,
  marketingAssetManifest: [ASSET],
};
const asset = {
  method: 'GET',
  path: ASSET,
  requestHeaders: {},
  status: 200,
  responseHeaders: { 'cache-control': 'public, max-age=31536000, immutable' },
};
const scope = {
  principalId: 'p-a',
  tenantId: 't-1',
  organizationId: 'o-1',
  workflowId: 'wf',
};
const journey = (id: string, store: string, res: string) => ({
  journeyId: id,
  stores: [store],
  projectionTypes: ['P'],
  intentTypes: ['I'],
  cacheResources: [res],
  retentionRule: 'max_age_7d',
  purgeRule: 'sign_out',
});
const pwa: OfflineBoundaryProfile = {
  ...V1,
  pwaMode: 'on',
  pwaJourneys: [journey('tt', 'tt:proj', '/assets/tt-abcdef12.js')],
};
const native: OfflineBoundaryProfile = {
  ...V1,
  nativeOperations: [
    {
      catalogueOperationId: 'attendance.capture.commit',
      offline: true,
      effectfulProvider: false,
    },
    {
      catalogueOperationId: 'payment.settlement.initiate',
      offline: false,
      effectfulProvider: true,
    },
  ],
};
const code = (fn: () => void): string | undefined => {
  try {
    fn();
  } catch (e) {
    return (e as { response?: { code?: string } }).response?.code;
  }
  return undefined;
};

describe('feature 27 row proofs', () => {
  it('BP-MARKETING-OFFLINE-BOUNDARY-001 FR-001: only an exact content-addressed manifest GET asset may be cached, never a navigation', () => {
    expect(mayMarketingCache(asset, manifest)).toEqual({ allowed: true });
    expect(mayMarketingCache({ ...asset, mode: 'navigate' }, manifest)).toEqual(
      { allowed: false, reason: 'navigation' },
    );
    expect(mayMarketingCache({ ...asset, path: '/api/me' }, manifest)).toEqual({
      allowed: false,
      reason: 'not_in_manifest',
    });
    expect(mayMarketingCache(asset, V1).allowed).toBe(false);
    expect(marketingWorkerAllowed(V1)).toBe(false);
    expect(marketingWorkerAllowed(manifest)).toBe(true);
  });

  it('BP-MARKETING-OFFLINE-BOUNDARY-001 FR-002: cookie, Authorization, tenant or no-store responses never enter a marketing cache', () => {
    const cases: [string, Partial<typeof asset>][] = [
      [
        'credentialed_request',
        { requestHeaders: { Authorization: 'Bearer x' } },
      ],
      ['session_cookie', { responseHeaders: { 'Set-Cookie': 's=1' } }],
      ['tenant_data', { responseHeaders: { 'X-Tenant-Id': 't-1' } }],
      ['no_store', { responseHeaders: { 'Cache-Control': 'no-store' } }],
    ];
    for (const [reason, patch] of cases) {
      expect(mayMarketingCache({ ...asset, ...patch }, manifest)).toEqual({
        allowed: false,
        reason,
      });
    }
  });

  it('BP-NATIVE-OFFLINE-BOUNDARY-001 FR-003: only an admitted offline-proven operation is offline-enabled, installing admits nothing', () => {
    expect(nativeOfflineOperationIds(V1)).toEqual([]);
    expect(nativeMayQueue('attendance.capture.commit', V1)).toEqual({
      allowed: false,
      reason: 'not_admitted',
    });
    expect(nativeOfflineOperationIds(native)).toEqual([
      'attendance.capture.commit',
    ]);
    expect(nativeMayQueue('grades.read', native).allowed).toBe(false);
    expect(code(() => assertSyncReplayAdmitted('attendance_records', V1))).toBe(
      'RELEASE.OPERATION.DISABLED',
    );
    expect(
      code(() => assertSyncReplayAdmitted('attendance_records', native)),
    ).toBeUndefined();
  });

  it('BP-NATIVE-OFFLINE-BOUNDARY-001 FR-004: unadmitted settlement is absent online and offline, admitted settlement needs a connection and is never queued', () => {
    for (const online of [true, false]) {
      expect(
        nativeOperationState('payment.settlement.initiate', online, V1),
      ).toBe('absent');
    }
    expect(
      nativeOperationState('payment.settlement.initiate', false, native),
    ).toBe('needs_connection');
    expect(
      nativeOperationState('payment.settlement.initiate', true, native),
    ).toBe('ready');
    expect(nativeMayQueue('payment.settlement.initiate', native)).toEqual({
      allowed: false,
      reason: 'provider_effect_never_queued',
    });
  });

  it('BP-NATIVE-OFFLINE-BOUNDARY-001 FR-005: replay accepts only allowlisted record types; an arbitrary table is refused before any domain access', () => {
    expect(
      code(() => assertSyncReplayAdmitted('attendance_records', native)),
    ).toBeUndefined();
    expect(
      code(() => assertSyncReplayAdmitted('api/v1/anything', native)),
    ).toBe('RELEASE.OPERATION.DISABLED');
    expect(code(() => assertSyncReplayAdmitted('grades', native))).toBe(
      'RELEASE.OPERATION.DISABLED',
    );
  });

  it('BP-PORTAL-OFFLINE-BOUNDARY-001 FR-006: a workflow without a custody approval, or without a bound scope, persists nothing', () => {
    expect(mayPortalPersist(scope, 'draft')).toEqual({
      allowed: false,
      reason: 'no_custody_approval',
    });
    const approved: OfflineBoundaryProfile = {
      ...V1,
      portalCustodyApprovals: [
        {
          workflowId: 'wf',
          dataClass: 'draft',
          kind: 'retained_draft',
          maxAgeHours: 24,
        },
      ],
    };
    expect(mayPortalPersist(scope, 'draft', approved)).toEqual({
      allowed: true,
    });
    expect(mayPortalPersist(scope, 'other', approved).allowed).toBe(false);
    expect(
      mayPortalPersist({ ...scope, organizationId: '' }, 'draft', approved),
    ).toEqual({ allowed: false, reason: 'unbound_scope' });
  });

  it('BP-PORTAL-OFFLINE-BOUNDARY-001 FR-007: a draft store key binds principal, tenant and school and a draft is never replayed', () => {
    const k = portalStoreKey(scope);
    for (const patch of [
      { principalId: 'p-b' },
      { tenantId: 't-2' },
      { organizationId: 'o-2' },
    ]) {
      expect(portalStoreKey({ ...scope, ...patch })).not.toBe(k);
    }
    expect(portalReplayAllowed()).toBe(false);
  });

  it('BP-PORTAL-OFFLINE-BOUNDARY-001 FR-008: no arbitrary HTTP request is replayable; the pack and every unmapped record type are disabled under V1', () => {
    expect(portalReplayAllowed()).toBe(false);
    expect(code(() => assertSyncReplayAdmitted('POST /anything', V1))).toBe(
      'RELEASE.OPERATION.DISABLED',
    );
    expect(code(() => assertSyncOfflinePackAdmitted(V1))).toBe(
      'RELEASE.OPERATION.DISABLED',
    );
  });

  it('BP-PWA-OFFLINE-BOUNDARY-001 FR-009: journeys must own distinct stores and resources and declare retention and purge', () => {
    expect(pwaPartitionViolations(pwa.pwaJourneys)).toEqual([]);
    const shared = [
      ...pwa.pwaJourneys,
      journey('gr', 'tt:proj', '/assets/tt-abcdef12.js'),
    ];
    expect(pwaPartitionViolations(shared).sort()).toEqual([
      'resource_shared:/assets/tt-abcdef12.js',
      'store_shared:tt:proj',
    ]);
    expect(
      pwaPartitionViolations([
        { ...journey('x', 's', '/a-abcdef12.js'), purgeRule: '' },
      ]),
    ).toEqual(['purge_missing:x']);
  });

  it('BP-PWA-OFFLINE-BOUNDARY-001 FR-010: cache and replay hold only admitted-journey resources and intents, never signed URLs or generic writes', () => {
    const entries = [
      { url: '/assets/tt-abcdef12.js' },
      { url: '/portal/finance' },
      { url: '/storage/v1/object/sign/docs/a.pdf?token=abc' },
    ];
    expect(pwaCacheViolations(entries, pwa).map((e) => e.url)).toEqual([
      '/portal/finance',
      '/storage/v1/object/sign/docs/a.pdf?token=abc',
    ]);
    expect(
      pwaReplayViolations(
        [
          { journeyId: 'tt', intentType: 'I' },
          { journeyId: 'tt', intentType: 'POST' },
        ],
        pwa,
      ),
    ).toEqual([{ journeyId: 'tt', intentType: 'POST' }]);
    expect(pwaCacheViolations(entries, V1)).toHaveLength(3);
  });

  it('BP-PWA-OFFLINE-BOUNDARY-001 FR-010: a signed private URL is evicted and flagged even when a journey declares it', () => {
    const signed = '/storage/v1/object/sign/docs/a.pdf?token=abc';
    const declared: OfflineBoundaryProfile = {
      ...V1,
      pwaMode: 'on',
      pwaJourneys: [journey('tt', 'tt:proj', signed)],
    };
    expect(
      pwaCacheViolations([{ url: signed }], declared).map((e) => e.url),
    ).toEqual([signed]);
    expect(pwaPartitionViolations(declared.pwaJourneys)).toEqual([
      'signed_url_declared:tt',
    ]);
  });

  it('BP-PWA-OFFLINE-BOUNDARY-001 FR-011: PWA mode off registers no worker and the offline pack is disabled', () => {
    expect(pwaRegistrationAllowed(V1)).toBe(false);
    expect(pwaRegistrationAllowed({ ...pwa, pwaMode: 'off' })).toBe(false);
    expect(pwaRegistrationAllowed(pwa)).toBe(true);
    expect(code(() => assertSyncOfflinePackAdmitted(V1))).toBe(
      'RELEASE.OPERATION.DISABLED',
    );
    expect(code(() => assertSyncOfflinePackAdmitted(pwa))).toBeUndefined();
  });
});
