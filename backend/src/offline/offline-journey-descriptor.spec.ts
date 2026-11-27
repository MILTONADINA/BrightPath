import { ServiceUnavailableException } from '@nestjs/common';
import {
  admitOfflineJourney,
  OfflineJourneyDescriptor,
  STAFF_PRELOAD_JOURNEY_DESCRIPTOR,
} from './offline-journey-descriptor';
import { OfflinePreloadService } from './offline-preload.service';
import type { OfflineRecoveryIssuance } from './offline-recovery-issuance.helper';
// Feature 28 FR-001: the preload asserts the profile admission for
// `offline.preload` before any domain read. These cases test the dataset and
// journey layers, so they run under an admitting profile double; the admission
// itself is proven against the real policy in offline-preload.service.spec.ts.
const ADMITTED_STAMP = { profile_id: 'FIXTURE_PROFILE', profile_generation: 1 };
function admittingIssuance(): OfflineRecoveryIssuance {
  return {
    admit: jest.fn().mockResolvedValue({
      operation: 'offline.preload',
      stamp: ADMITTED_STAMP,
      keys: [],
      organizationIds: ['school-a'],
    }),
    filterOperations: jest.fn().mockReturnValue(['offline.preload']),
    isCurrent: jest.fn().mockReturnValue(true),
    assertCurrent: jest.fn(),
  };
}


// FR-029: GET /offline/preload is refused by the release-profile gate before any
// read (see offline-fr029-unlisted-preload-refusal.spec.ts). These cases keep
// the gated legacy bundle logic covered, so the gate is opened here only.
jest.mock('./offline-preload-profile-gate.helper', () => ({
  assertOfflinePreloadBundleListed: jest.fn(),
}));

// Spec: features/feature-57-api-sync.md FR-002 (BP-OFFLINE-PRELOAD-001).
// A preload or queue MUST NOT activate when the journey descriptor lacks a
// schema, queue bound, revocation policy or reset behaviour.

const incomplete = (
  overrides: Partial<OfflineJourneyDescriptor>,
): OfflineJourneyDescriptor => ({
  ...STAFF_PRELOAD_JOURNEY_DESCRIPTOR,
  ...overrides,
});

describe('FR-002 journey descriptor admission', () => {
  it('FR-002: admits the complete reviewed staff preload descriptor', () => {
    expect(admitOfflineJourney(STAFF_PRELOAD_JOURNEY_DESCRIPTOR)).toEqual({
      admitted: true,
      missing: [],
    });
  });

  it.each([
    ['schema_version', { schema_version: null }],
    ['queue_bound', { queue_bound: null }],
    ['queue_bound', { queue_bound: 0 }],
    ['revocation_policy', { revocation_policy: '  ' }],
    ['reset_behaviour', { reset_behaviour: null }],
  ] as const)(
    'FR-002: refuses activation when %s is missing or invalid',
    (field, overrides) => {
      const result = admitOfflineJourney(incomplete(overrides));
      expect(result.admitted).toBe(false);
      expect(result.missing).toContain(field);
    },
  );

  it('FR-002: reports every missing field together', () => {
    const result = admitOfflineJourney(
      incomplete({
        schema_version: null,
        queue_bound: null,
        revocation_policy: null,
        reset_behaviour: null,
      }),
    );
    expect(result.missing).toEqual([
      'schema_version',
      'queue_bound',
      'revocation_policy',
      'reset_behaviour',
    ]);
  });
});

describe('FR-002 preload gating through OfflinePreloadService', () => {
  let prisma: Record<string, { findMany: jest.Mock; findUnique: jest.Mock }>;
  let service: OfflinePreloadService;

  beforeEach(() => {
    const model = () => ({
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(null),
    });
    prisma = {
      profiles: model(),
      user_roles: model(),
      students: model(),
      classes: model(),
      subjects: model(),
      attendance_entries: model(),
      messages: model(),
    };
    service = new OfflinePreloadService(prisma as never, admittingIssuance());
  });

  it('FR-002: refuses preload with a coded error before any data read when the descriptor is not admitted', async () => {
    const broken = incomplete({ revocation_policy: null });
    const attempt = service.preload('user-1', broken);
    await expect(attempt).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(attempt).rejects.toMatchObject({
      response: {
        code: 'OFFLINE.JOURNEY_NOT_ADMITTED',
        journey_id: 'staff_offline_preload',
        missing: ['revocation_policy'],
      },
    });
    for (const model of Object.values(prisma)) {
      expect(model.findMany).not.toHaveBeenCalled();
      expect(model.findUnique).not.toHaveBeenCalled();
    }
  });

  it('FR-002: the default reviewed descriptor lets the preload proceed to tenant resolution', async () => {
    await expect(service.preload('user-1')).resolves.toEqual({
      // FR-001: an actor with no tenant gets an empty bundle labelled UNAVAILABLE.
      dataset: expect.objectContaining({
        dataset_id: 'staff_offline_preload',
        status: 'UNAVAILABLE',
        reasons: expect.arrayContaining(['NO_AUTHORIZED_SCOPE']),
      }),
      ...ADMITTED_STAMP,
      students: [],
      classes: [],
      subjects: [],
      attendance: [],
      messages: [],
    });
    expect(prisma.profiles.findUnique).toHaveBeenCalled();
  });
});
