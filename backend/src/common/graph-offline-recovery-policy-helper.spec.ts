// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-28-offline-recovery.md (BP-COUNTRY-PROFILE-EVIDENCE-001).
import {
  FIRST_SCHOOL_PORTAL_V1,
  OFFLINE_RECOVERY_OPERATIONS,
  OFFLINE_RECOVERY_POLICY_INPUT,
  OFFLINE_RECOVERY_UNAVAILABLE,
  decideAdmission,
  evaluateSupportClaim,
  filterAdmittedOperations,
  offlineBoundaryStatement,
  resolveOperationLink,
  runtimeAdmittedTuples,
  type OfflineRecoveryAdmissionTuple,
  type OfflineRecoveryEvidenceCohort,
  type OfflineRecoveryPolicyInput,
  type OfflineRecoveryProfileKey,
} from './graph-offline-recovery-policy-helper';

const NOW = new Date('2026-11-10T08:00:00.000Z');
const FROM = new Date('2026-11-01T00:00:00.000Z');
const KENYA_PROFILE = 'FIXTURE_KE_PRIMARY_DAY_V1';

// Synthetic adverse fixture (no real cohort exists until LB-04-FACTS).
const KENYA_COHORT: OfflineRecoveryEvidenceCohort = {
  cohortId: 'cohort-ke-primary-day-fixture',
  countryCode: 'KE',
  institutionType: 'primary_day',
  recruitment: 'synthetic fixture school',
  setting: 'primary day school',
  device: 'low-end Android fixture',
  language: 'English',
  limitations: 'synthetic; not a production cohort',
};

const kenyaKey: OfflineRecoveryProfileKey = {
  countryCode: 'KE',
  institutionType: 'primary_day',
  profileId: KENYA_PROFILE,
};
const ugandaKey: OfflineRecoveryProfileKey = {
  countryCode: 'UG',
  institutionType: 'primary_day',
  profileId: KENYA_PROFILE,
};
const universityKey: OfflineRecoveryProfileKey = {
  countryCode: 'KE',
  institutionType: 'university',
  profileId: KENYA_PROFILE,
};

function kenyaTuples(): readonly OfflineRecoveryAdmissionTuple[] {
  const verdict = evaluateSupportClaim(
    {
      profileId: KENYA_PROFILE,
      countryCode: 'KE',
      institutionType: 'primary_day',
      operations: ['offline.pack.list', 'offline.preload', 'sync.replay'],
      evidenceCohortId: KENYA_COHORT.cohortId,
    },
    [KENYA_COHORT],
    FROM,
    3,
    NOW,
  );
  if (!verdict.accepted) throw new Error('fixture claim must be accepted');
  return verdict.tuples;
}

describe('graph offline-recovery policy helper', () => {
  it('policy: BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant', () => {
    const tuples = kenyaTuples();
    // The Kenyan claim names its exact operations and cohort.
    expect(tuples.map((t) => t.operation)).toEqual([
      'offline.pack.list',
      'offline.preload',
      'sync.replay',
    ]);
    expect(new Set(tuples.map((t) => t.evidenceCohortId))).toEqual(
      new Set([KENYA_COHORT.cohortId]),
    );

    // A second country and a university variant using the Kenyan cohort as
    // proof are refused at admission.
    const second = evaluateSupportClaim(
      {
        profileId: 'FIXTURE_UG_PRIMARY_DAY_V1',
        countryCode: 'UG',
        institutionType: 'primary_day',
        operations: ['offline.pack.list'],
        evidenceCohortId: KENYA_COHORT.cohortId,
      },
      [KENYA_COHORT],
      FROM,
      3,
      NOW,
    );
    expect(second).toEqual({
      accepted: false,
      reason: 'cohort_country_mismatch',
    });
    const university = evaluateSupportClaim(
      {
        profileId: 'FIXTURE_KE_UNIVERSITY_V1',
        countryCode: 'KE',
        institutionType: 'university',
        operations: ['offline.pack.list'],
        evidenceCohortId: KENYA_COHORT.cohortId,
      },
      [KENYA_COHORT],
      FROM,
      3,
      NOW,
    );
    expect(university).toEqual({
      accepted: false,
      reason: 'cohort_institution_mismatch',
    });

    // Zero operations of the second profile or variant are admitted, while
    // every Kenyan operation stays admitted and unchanged.
    for (const operation of OFFLINE_RECOVERY_OPERATIONS) {
      expect(
        decideAdmission(tuples, [KENYA_COHORT], ugandaKey, operation, NOW)
          .admitted,
      ).toBe(false);
      expect(
        decideAdmission(tuples, [KENYA_COHORT], universityKey, operation, NOW)
          .admitted,
      ).toBe(false);
    }
    for (const t of tuples) {
      expect(
        decideAdmission(tuples, [KENYA_COHORT], kenyaKey, t.operation, NOW),
      ).toEqual({ admitted: true, tuple: t });
    }
    expect(kenyaTuples()).toEqual(tuples);
  });

  it("policy: BP-COUNTRY-PROFILE-EVIDENCE-AC-002: A search/deep link/generated SDK cannot expose an unsupported country's operation", () => {
    const tuples = kenyaTuples();
    const catalogueOperations = [...OFFLINE_RECOVERY_OPERATIONS];

    // Generated SDK list / search projection for the unsupported country: 0.
    expect(
      filterAdmittedOperations(
        catalogueOperations,
        (op) => op,
        tuples,
        [KENYA_COHORT],
        ugandaKey,
        NOW,
      ),
    ).toEqual([]);
    // Same projection for the admitted profile keeps only its operations.
    expect(
      filterAdmittedOperations(
        catalogueOperations,
        (op) => op,
        tuples,
        [KENYA_COHORT],
        kenyaKey,
        NOW,
      ),
    ).toEqual(['offline.pack.list', 'offline.preload', 'sync.replay']);

    // Deep link: unadmitted resolves exactly like an unknown target.
    const unadmitted = resolveOperationLink(
      'offline.pack.list',
      tuples,
      [KENYA_COHORT],
      ugandaKey,
      NOW,
    );
    const unknown = resolveOperationLink(
      'OP-X',
      tuples,
      [KENYA_COHORT],
      ugandaKey,
      NOW,
    );
    expect(unadmitted).toEqual(unknown);
    expect(unadmitted).toEqual({
      available: false,
      outcome: OFFLINE_RECOVERY_UNAVAILABLE,
    });
    expect(JSON.stringify(unadmitted)).not.toContain(KENYA_PROFILE);
    expect(OFFLINE_RECOVERY_UNAVAILABLE).toEqual({
      status: 404,
      code: 'RELEASE.OPERATION.DISABLED',
      message: 'This operation is not available.',
    });
  });
});

describe('FR-001 claims name their exact operation set and evidence cohort', () => {
  const claim = {
    profileId: KENYA_PROFILE,
    countryCode: 'KE',
    institutionType: 'primary_day',
    operations: ['offline.preload'],
    evidenceCohortId: KENYA_COHORT.cohortId,
  };

  it('refuses a claim without operation ids', () => {
    expect(
      evaluateSupportClaim(
        { ...claim, operations: [] },
        [KENYA_COHORT],
        FROM,
        1,
        NOW,
      ),
    ).toEqual({ accepted: false, reason: 'operations_missing' });
  });

  it('refuses a claim naming an operation outside the catalogue', () => {
    expect(
      evaluateSupportClaim(
        { ...claim, operations: ['offline.preload', 'OP-X'] },
        [KENYA_COHORT],
        FROM,
        1,
        NOW,
      ),
    ).toEqual({ accepted: false, reason: 'operation_unknown' });
  });

  it('refuses a claim without an evidence cohort', () => {
    expect(
      evaluateSupportClaim(
        { ...claim, evidenceCohortId: ' ' },
        [KENYA_COHORT],
        FROM,
        1,
        NOW,
      ),
    ).toEqual({ accepted: false, reason: 'cohort_missing' });
  });

  it('refuses an unrecorded cohort and a cohort missing its research fields', () => {
    expect(
      evaluateSupportClaim(
        { ...claim, evidenceCohortId: 'cohort-unknown' },
        [KENYA_COHORT],
        FROM,
        1,
        NOW,
      ),
    ).toEqual({ accepted: false, reason: 'cohort_unknown' });
    expect(
      evaluateSupportClaim(
        claim,
        [{ ...KENYA_COHORT, limitations: '' }],
        FROM,
        1,
        NOW,
      ),
    ).toEqual({ accepted: false, reason: 'cohort_incomplete' });
  });

  it('refuses a claim whose cohort is superseded', () => {
    expect(
      evaluateSupportClaim(
        claim,
        [{ ...KENYA_COHORT, supersededAt: FROM }],
        FROM,
        1,
        NOW,
      ),
    ).toEqual({ accepted: false, reason: 'cohort_superseded' });
  });

  it('stamps every accepted tuple with the cohort and profile generation', () => {
    const verdict = evaluateSupportClaim(
      { ...claim, operations: ['offline.preload', 'offline.preload'] },
      [KENYA_COHORT],
      FROM,
      7,
      NOW,
    );
    expect(verdict).toEqual({
      accepted: true,
      tuples: [
        {
          profileId: KENYA_PROFILE,
          countryCode: 'KE',
          institutionType: 'PRIMARY_DAY',
          operation: 'offline.preload',
          evidenceCohortId: KENYA_COHORT.cohortId,
          effectiveFrom: FROM,
          effectiveTo: null,
          profileGeneration: 7,
        },
      ],
    });
  });
});

describe('FR-002 the admission key is the full tuple and absence denies', () => {
  const tuples = kenyaTuples();

  it('denies an operation the profile does not list', () => {
    expect(
      decideAdmission(
        tuples,
        [KENYA_COHORT],
        kenyaKey,
        'offline.pack.create',
        NOW,
      ),
    ).toEqual({ admitted: false, reason: 'tuple_absent' });
  });

  it('denies a different profile id with the same country and variant', () => {
    expect(
      decideAdmission(
        tuples,
        [KENYA_COHORT],
        { ...kenyaKey, profileId: 'OTHER_PROFILE' },
        'offline.preload',
        NOW,
      ),
    ).toEqual({ admitted: false, reason: 'tuple_absent' });
  });

  it('denies before the effective window and after it closes', () => {
    const early = new Date('2026-10-01T00:00:00.000Z');
    expect(
      decideAdmission(
        tuples,
        [KENYA_COHORT],
        kenyaKey,
        'offline.preload',
        early,
      ),
    ).toEqual({ admitted: false, reason: 'not_yet_effective' });
    const closed = tuples.map((t) => ({ ...t, effectiveTo: FROM }));
    expect(
      decideAdmission(closed, [KENYA_COHORT], kenyaKey, 'offline.preload', NOW),
    ).toEqual({ admitted: false, reason: 'expired' });
  });

  it('withdraws the operation when the evidence cohort is superseded', () => {
    expect(
      decideAdmission(
        tuples,
        [{ ...KENYA_COHORT, supersededAt: FROM }],
        kenyaKey,
        'offline.preload',
        NOW,
      ),
    ).toEqual({ admitted: false, reason: 'cohort_superseded' });
    expect(
      decideAdmission(tuples, [], kenyaKey, 'offline.preload', NOW),
    ).toEqual({ admitted: false, reason: 'cohort_superseded' });
  });

  it('refuses a pack or intent stamped with another profile generation', () => {
    expect(
      decideAdmission(
        tuples,
        [KENYA_COHORT],
        kenyaKey,
        'offline.preload',
        NOW,
        2,
      ),
    ).toEqual({ admitted: false, reason: 'generation_mismatch' });
    expect(
      decideAdmission(
        tuples,
        [KENYA_COHORT],
        kenyaKey,
        'offline.preload',
        NOW,
        3,
      ).admitted,
    ).toBe(true);
  });

  it('a non-activating policy input admits nothing even when it lists tuples', () => {
    const listed: OfflineRecoveryPolicyInput = {
      ...OFFLINE_RECOVERY_POLICY_INPUT,
      activating: false,
      tuples,
      cohorts: [KENYA_COHORT],
    };
    expect(runtimeAdmittedTuples(listed)).toEqual([]);
    expect(runtimeAdmittedTuples({ ...listed, activating: true })).toEqual(
      tuples,
    );
  });
});

describe('US-28.1 profile-admission check with the Kenyan cohort fixture', () => {
  it('refuses a second country and a university variant while the Kenyan claim stays valid', () => {
    const before = kenyaTuples();
    for (const [countryCode, institutionType, reason] of [
      ['TZ', 'primary_day', 'cohort_country_mismatch'],
      ['KE', 'university', 'cohort_institution_mismatch'],
    ] as const) {
      expect(
        evaluateSupportClaim(
          {
            profileId: `${countryCode}_${institutionType}`,
            countryCode,
            institutionType,
            operations: ['sync.replay'],
            evidenceCohortId: KENYA_COHORT.cohortId,
          },
          [KENYA_COHORT],
          FROM,
          3,
          NOW,
        ),
      ).toEqual({ accepted: false, reason });
    }
    expect(kenyaTuples()).toEqual(before);
    expect(
      decideAdmission(before, [KENYA_COHORT], kenyaKey, 'sync.replay', NOW)
        .admitted,
    ).toBe(true);
  });
});

describe('FR-006 boundary statement is bounded by the evidence cohort', () => {
  const v1Key: OfflineRecoveryProfileKey = {
    countryCode: 'KE',
    institutionType: 'k12',
    profileId: FIRST_SCHOOL_PORTAL_V1,
  };

  it("states 'none' for FIRST_SCHOOL_PORTAL_V1", () => {
    expect(OFFLINE_RECOVERY_POLICY_INPUT.profileId).toBe(
      FIRST_SCHOOL_PORTAL_V1,
    );
    expect(OFFLINE_RECOVERY_POLICY_INPUT.activating).toBe(false);
    expect(
      offlineBoundaryStatement(OFFLINE_RECOVERY_POLICY_INPUT, v1Key, NOW),
    ).toEqual({
      profileId: FIRST_SCHOOL_PORTAL_V1,
      profileGeneration: OFFLINE_RECOVERY_POLICY_INPUT.profileGeneration,
      offlineCapablePortion: 'none',
      recoveryPoint: 'none',
      attentionStatesOwner: 'BPB-API-SYNC',
      evidenceCohortIds: [],
    });
  });

  it('names only the admitted operations and their cohort for an evidenced profile', () => {
    const input: OfflineRecoveryPolicyInput = {
      ...OFFLINE_RECOVERY_POLICY_INPUT,
      profileId: KENYA_PROFILE,
      activating: true,
      tuples: kenyaTuples(),
      cohorts: [KENYA_COHORT],
    };
    const statement = offlineBoundaryStatement(input, kenyaKey, NOW);
    expect(statement.offlineCapablePortion).toEqual([
      'offline.pack.list',
      'offline.preload',
      'sync.replay',
    ]);
    expect(statement.evidenceCohortIds).toEqual([KENYA_COHORT.cohortId]);
    expect(statement.recoveryPoint).toBe('server_acknowledged_only');
    // The same input says 'none' for a key it does not admit.
    expect(
      offlineBoundaryStatement(input, ugandaKey, NOW).offlineCapablePortion,
    ).toBe('none');
  });
});
