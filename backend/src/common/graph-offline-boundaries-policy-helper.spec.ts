import {
  FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  MarketingCacheCandidate,
  OfflineBoundaryProfile,
  isContentAddressedAssetPath,
  marketingWorkerAllowed,
  mayMarketingCache,
  mayPortalPersist,
  portalReplayAllowed,
  portalStoreKey,
} from './graph-offline-boundaries-policy.helper';
import {
  isSignedPrivateUrl,
  nativeMayQueue,
  nativeOfflineOperationIds,
  nativeOperationState,
  pwaCacheViolations,
  pwaPartitionViolations,
  pwaRegistrationAllowed,
  pwaReplayViolations,
} from './graph-offline-boundaries-journeys.helper';

const ASSET = '/_next/static/chunks/app/page-1a2b3c4d5e6f7a8b.js';

const withManifest: OfflineBoundaryProfile = {
  ...FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  profileId: 'TEST_ASSET_ONLY',
  marketingAssetManifest: [ASSET],
};

const publicAsset = {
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
  workflowId: 'attendance-draft',
};

const pwaProfile: OfflineBoundaryProfile = {
  ...FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  profileId: 'TEST_PWA_ONE_JOURNEY',
  pwaMode: 'on',
  pwaJourneys: [
    {
      journeyId: 'timetable-read',
      stores: ['timetable-read:projection'],
      projectionTypes: ['TimetableWeekProjection'],
      intentTypes: [],
      cacheResources: ['/assets/timetable-abcdef12.js'],
      retentionRule: 'max_age_7d',
      purgeRule: 'sign_out_revocation_profile_withdrawal',
    },
  ],
};

const nativeProfile: OfflineBoundaryProfile = {
  ...FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  profileId: 'TEST_NATIVE_ATTENDANCE',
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

it('policy: BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache', () => {
  expect(mayMarketingCache(publicAsset, withManifest)).toEqual({
    allowed: true,
  });
  expect(
    mayMarketingCache(
      { ...publicAsset, path: '/portal/students' },
      withManifest,
    ),
  ).toEqual({ allowed: false, reason: 'not_in_manifest' });
  expect(
    mayMarketingCache({ ...publicAsset, mode: 'navigate' }, withManifest),
  ).toEqual({ allowed: false, reason: 'navigation' });
  // V1 has no manifest, so nothing is cacheable and no worker ships (O-27-2).
  expect(mayMarketingCache(publicAsset).allowed).toBe(false);
  expect(marketingWorkerAllowed()).toBe(false);
});

it('policy: BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data', () => {
  expect(mayPortalPersist(scope, 'attendance')).toEqual({
    allowed: false,
    reason: 'no_custody_approval',
  });
  const approved: OfflineBoundaryProfile = {
    ...FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
    portalCustodyApprovals: [
      {
        workflowId: 'attendance-draft',
        dataClass: 'attendance',
        kind: 'retained_draft',
        maxAgeHours: 24,
      },
    ],
  };
  expect(mayPortalPersist(scope, 'attendance', approved).allowed).toBe(true);
  expect(mayPortalPersist(scope, 'grades', approved).allowed).toBe(false);
  expect(portalReplayAllowed()).toBe(false);
});

it('policy: BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent', () => {
  expect(pwaPartitionViolations(pwaProfile.pwaJourneys)).toEqual([]);
  const signed = { url: '/files/report.pdf?token=abc&expires=1' };
  const unrelated = { url: '/portal/finance' };
  const own = { url: '/assets/timetable-abcdef12.js' };
  expect(pwaCacheViolations([own, signed, unrelated], pwaProfile)).toEqual([
    signed,
    unrelated,
  ]);
  expect(
    pwaReplayViolations(
      [{ journeyId: 'timetable-read', intentType: 'GenericHttpWrite' }],
      pwaProfile,
    ),
  ).toHaveLength(1);
  // V1: PWA mode off; nothing registers and every entry must be evicted.
  expect(pwaRegistrationAllowed()).toBe(false);
  expect(pwaCacheViolations([own])).toEqual([own]);
});

it('policy: BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route', () => {
  expect(nativeOfflineOperationIds(nativeProfile)).toEqual([
    'attendance.capture.commit',
  ]);
  expect(
    nativeMayQueue('attendance.capture.commit', nativeProfile).allowed,
  ).toBe(true);
  expect(nativeMayQueue('payment.settlement.initiate', nativeProfile)).toEqual({
    allowed: false,
    reason: 'provider_effect_never_queued',
  });
  expect(
    nativeOperationState('payment.settlement.initiate', false, nativeProfile),
  ).toBe('needs_connection');
  // V1 admits nothing: every operation is absent online and offline.
  expect(nativeOfflineOperationIds()).toEqual([]);
  expect(nativeOperationState('payment.settlement.initiate', true)).toBe(
    'absent',
  );
  expect(nativeOperationState('attendance.capture.commit', false)).toBe(
    'absent',
  );
});

describe('feature 27 rows', () => {
  it('FR-001: only exact, content-addressed manifest assets are cacheable', () => {
    expect(isContentAddressedAssetPath(ASSET)).toBe(true);
    expect(isContentAddressedAssetPath('/pricing')).toBe(false);
    expect(isContentAddressedAssetPath('/_next/static/chunks/main.js')).toBe(
      false,
    );
    expect(isContentAddressedAssetPath(`${ASSET}?v=1`)).toBe(false);
    const prefixOnly = {
      ...withManifest,
      marketingAssetManifest: ['/_next/static/'],
    };
    expect(mayMarketingCache(publicAsset, prefixOnly).allowed).toBe(false);
  });

  it.each<[string, Partial<MarketingCacheCandidate>]>([
    ['credentialed_request', { requestHeaders: { Authorization: 'Bearer x' } }],
    ['credentialed_request', { requestHeaders: { cookie: 'bp_session=1' } }],
    ['session_cookie', { responseHeaders: { 'Set-Cookie': 'bp_session=1' } }],
    ['tenant_data', { responseHeaders: { 'x-tenant-id': 't-1' } }],
    ['no_store', { responseHeaders: { 'Cache-Control': 'no-store' } }],
    [
      'no_store',
      { responseHeaders: { 'cache-control': 'private, max-age=60' } },
    ],
    ['credential_vary', { responseHeaders: { vary: 'Cookie' } }],
    ['non_200', { status: 302 }],
    ['non_get', { method: 'POST' }],
  ])(
    'FR-002: an incidental %s response never enters a marketing cache',
    (reason, patch) => {
      expect(
        mayMarketingCache({ ...publicAsset, ...patch }, withManifest),
      ).toEqual({
        allowed: false,
        reason,
      });
    },
  );

  it('US-27.1: the V1 marketing cache inventory is empty', () => {
    expect(
      FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY.marketingAssetManifest,
    ).toEqual([]);
  });

  it('FR-006: an unbound scope never persists even with an approval', () => {
    expect(
      mayPortalPersist({ ...scope, organizationId: '' }, 'attendance'),
    ).toEqual({
      allowed: false,
      reason: 'unbound_scope',
    });
  });

  it('FR-007: drafts are keyed to principal, tenant, leaf school and workflow', () => {
    const a = portalStoreKey(scope);
    expect(portalStoreKey({ ...scope, principalId: 'p-b' })).not.toBe(a);
    expect(portalStoreKey({ ...scope, organizationId: 'o-2' })).not.toBe(a);
    expect(portalStoreKey({ ...scope, tenantId: 't-2' })).not.toBe(a);
  });

  it('FR-009: shared stores and missing purge rules are partition violations', () => {
    const [journey] = pwaProfile.pwaJourneys;
    expect(
      pwaPartitionViolations([
        journey,
        {
          ...journey,
          journeyId: 'grades-read',
          cacheResources: [],
          purgeRule: '',
        },
      ]),
    ).toEqual([
      'purge_missing:grades-read',
      'store_shared:timetable-read:projection',
    ]);
  });

  it('FR-010: signed private URLs are recognised in every common form', () => {
    expect(isSignedPrivateUrl('/storage/v1/object/sign/docs/a.pdf')).toBe(true);
    expect(isSignedPrivateUrl('https://x/y.pdf?X-Amz-Signature=1')).toBe(true);
    expect(isSignedPrivateUrl('/assets/app-abcdef12.js')).toBe(false);
  });

  it('FR-011: PWA mode on without an admitted journey still registers nothing', () => {
    expect(
      pwaRegistrationAllowed({
        ...FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
        pwaMode: 'on',
      }),
    ).toBe(false);
    expect(pwaRegistrationAllowed(pwaProfile)).toBe(true);
  });

  it('FR-003: an admitted operation without offline evidence cannot queue', () => {
    const online = {
      ...nativeProfile,
      nativeOperations: [
        {
          catalogueOperationId: 'grades.read',
          offline: false,
          effectfulProvider: false,
        },
      ],
    };
    expect(nativeMayQueue('grades.read', online)).toEqual({
      allowed: false,
      reason: 'no_offline_evidence',
    });
    expect(nativeOperationState('grades.read', false, online)).toBe(
      'needs_connection',
    );
  });

  it('FR-004: an admitted settlement is ready online and never queued offline', () => {
    expect(
      nativeOperationState('payment.settlement.initiate', true, nativeProfile),
    ).toBe('ready');
    expect(nativeMayQueue('payment.settlement.initiate')).toEqual({
      allowed: false,
      reason: 'not_admitted',
    });
  });
});
