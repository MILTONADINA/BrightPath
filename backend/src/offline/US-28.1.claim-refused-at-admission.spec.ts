// Feature 28 US-28.1 (BP-COUNTRY-PROFILE-EVIDENCE-AC-001, SC-001): an
// offline-recovery support claim that lacks its exact operation ids or its
// evidence cohort id, or that cites another country's or institution
// variant's cohort, is refused at admission and contributes ZERO tuples to
// runtimeAdmittedTuples, ProfileAdmissionPolicy and the operator read, while
// the valid Kenyan claim stays admitted and unchanged. Synthetic Kenyan cohort
// fixture; no real cohort exists until LB-04-FACTS.
import {
  OFFLINE_RECOVERY_UNAVAILABLE,
  evaluateSupportClaim,
  runtimeAdmittedTuples,
  tupleClaimRefusal,
  type OfflineRecoveryAdmissionTuple,
  type OfflineRecoveryEvidenceCohort,
  type OfflineRecoveryPolicyInput,
} from '../common/graph-offline-recovery-policy-helper';
import {
  admitOfflineRecoverySupportClaims,
  offlineRecoveryDenialReason,
  refusedOfflineRecoveryTuples,
} from './offline-recovery-claims.helper';
import {
  ProfileAdmissionPolicy,
  pageOfflineRecoveryAdmissions,
} from './offline-recovery.helper';

const NOW = new Date('2026-11-10T08:00:00.000Z');
const FROM = new Date('2026-11-01T00:00:00.000Z');
const PROFILE = 'FIXTURE_KE_PRIMARY_DAY_V1';
const KENYA: OfflineRecoveryEvidenceCohort = {
  cohortId: 'cohort-ke-primary-day-fixture',
  countryCode: 'KE',
  institutionType: 'primary_day',
  recruitment: 'synthetic fixture school',
  setting: 'primary day school',
  device: 'low-end Android fixture',
  language: 'English',
  limitations: 'synthetic; not a production cohort',
};

function kenyaTuples(): readonly OfflineRecoveryAdmissionTuple[] {
  const verdict = evaluateSupportClaim(
    {
      profileId: PROFILE,
      countryCode: 'KE',
      institutionType: 'primary_day',
      operations: ['offline.pack.list', 'offline.preload', 'sync.replay'],
      evidenceCohortId: KENYA.cohortId,
    },
    [KENYA],
    FROM,
    3,
    NOW,
  );
  if (!verdict.accepted) throw new Error('fixture claim must be accepted');
  return verdict.tuples;
}

/** The Kenyan tuples plus forged tuples that cite the Kenyan cohort. */
function forgedInput(): OfflineRecoveryPolicyInput {
  const base = kenyaTuples()[0];
  const forged: OfflineRecoveryAdmissionTuple[] = [
    { ...base, countryCode: 'UG', operation: 'offline.pack.list' },
    { ...base, institutionType: 'UNIVERSITY', operation: 'offline.pack.list' },
    {
      ...base,
      countryCode: 'UG',
      evidenceCohortId: '',
      operation: 'offline.preload',
    },
    { ...base, countryCode: 'UG', operation: '' as never },
    { ...base, countryCode: 'UG', evidenceCohortId: 'cohort-unknown' },
  ];
  return {
    version: 1,
    profileId: PROFILE,
    activating: true,
    profileGeneration: 3,
    tuples: [...kenyaTuples(), ...forged],
    cohorts: [KENYA],
  };
}

function prisma(countryCode: string, type: string) {
  return {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: countryCode }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: 'org-1' }]),
    },
    schools: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ organization_id: 'org-1', type }]),
      findFirst: jest.fn().mockResolvedValue({ type }),
    },
  };
}

async function denial(policy: ProfileAdmissionPolicy) {
  return policy.assertForActor('tenant-2', 'actor-2', 'offline.pack.list').then(
    () => null,
    (e: {
      code?: string;
      getStatus?: () => number;
      getResponse?: () => unknown;
    }) => e,
  );
}

describe('US-28.1 claim refused at admission', () => {
  it('refuses forged tuples and contributes zero of them at runtime', () => {
    const input = forgedInput();
    expect(runtimeAdmittedTuples(input)).toEqual(kenyaTuples());
    expect(refusedOfflineRecoveryTuples(input).map((r) => r.reason)).toEqual([
      'cohort_country_mismatch',
      'cohort_institution_mismatch',
      'cohort_missing',
      'operations_missing',
      'cohort_unknown',
    ]);
  });

  it('names each refusal reason for one tuple without touching the Kenyan tuple', () => {
    const [kenya] = kenyaTuples();
    expect(tupleClaimRefusal(kenya, [KENYA])).toBeNull();
    expect(tupleClaimRefusal({ ...kenya, countryCode: 'UG' }, [KENYA])).toBe(
      'cohort_country_mismatch',
    );
    expect(
      tupleClaimRefusal({ ...kenya, institutionType: 'university' }, [KENYA]),
    ).toBe('cohort_institution_mismatch');
    expect(
      tupleClaimRefusal({ ...kenya, evidenceCohortId: ' ' }, [KENYA]),
    ).toBe('cohort_missing');
    expect(
      tupleClaimRefusal({ ...kenya, operation: 'grades.write' as never }, [
        KENYA,
      ]),
    ).toBe('operation_unknown');
    expect(tupleClaimRefusal(kenya, [{ ...KENYA, limitations: '' }])).toBe(
      'cohort_incomplete',
    );
  });

  it('the operator read lists only the Kenyan tuples', () => {
    const page = pageOfflineRecoveryAdmissions(
      forgedInput(),
      100,
      undefined,
      NOW,
    );
    expect(page.next_cursor).toBeNull();
    expect(page.data).toHaveLength(kenyaTuples().length);
    for (const row of page.data) {
      expect(row.country_code).toBe('KE');
      expect(row.institution_type).toBe('PRIMARY_DAY');
      expect(row.evidence_cohort_id).toBe(KENYA.cohortId);
      expect(row.stale).toBe(false);
    }
  });

  it('a Ugandan and a university tenant get the typed unavailable outcome; Kenya stays admitted', async () => {
    const input = forgedInput();
    for (const [country, type] of [
      ['UG', 'primary_day'],
      ['KE', 'university'],
    ] as const) {
      const error = await denial(
        new ProfileAdmissionPolicy(
          prisma(country, type) as never,
          input,
          () => NOW,
        ),
      );
      expect(error?.code).toBe(OFFLINE_RECOVERY_UNAVAILABLE.code);
      expect(error?.getStatus?.()).toBe(404);
      expect(JSON.stringify(error?.getResponse?.())).not.toContain(
        KENYA.cohortId,
      );
    }
    await expect(
      new ProfileAdmissionPolicy(
        prisma('KE', 'primary_day') as never,
        input,
        () => NOW,
      ).assertForActor('tenant-1', 'actor-1', 'offline.pack.list'),
    ).resolves.toBeUndefined();
  });

  it('submitted claims citing the Kenyan cohort are refused and add nothing', () => {
    const before: OfflineRecoveryPolicyInput = {
      version: 1,
      profileId: PROFILE,
      activating: true,
      profileGeneration: 3,
      tuples: kenyaTuples(),
      cohorts: [KENYA],
    };
    const result = admitOfflineRecoverySupportClaims(
      before,
      [
        {
          profileId: 'UG_V1',
          countryCode: 'UG',
          institutionType: 'primary_day',
          operations: ['offline.preload'],
          evidenceCohortId: KENYA.cohortId,
        },
        {
          profileId: 'KE_UNI_V1',
          countryCode: 'KE',
          institutionType: 'university',
          operations: ['offline.preload'],
          evidenceCohortId: KENYA.cohortId,
        },
        {
          profileId: PROFILE,
          countryCode: 'KE',
          institutionType: 'primary_day',
          operations: [],
          evidenceCohortId: KENYA.cohortId,
        },
        {
          profileId: PROFILE,
          countryCode: 'KE',
          institutionType: 'primary_day',
          operations: ['offline.preload'],
          evidenceCohortId: '',
        },
      ],
      FROM,
      NOW,
    );
    expect(result.verdicts).toEqual([
      { accepted: false, reason: 'cohort_country_mismatch' },
      { accepted: false, reason: 'cohort_institution_mismatch' },
      { accepted: false, reason: 'operations_missing' },
      { accepted: false, reason: 'cohort_missing' },
    ]);
    expect(result.input.tuples).toEqual(kenyaTuples());
    expect(runtimeAdmittedTuples(result.input)).toEqual(kenyaTuples());
  });

  it('an accepted claim for a new operation is appended without changing the Kenyan tuples', () => {
    const before: OfflineRecoveryPolicyInput = {
      version: 1,
      profileId: PROFILE,
      activating: true,
      profileGeneration: 3,
      tuples: kenyaTuples(),
      cohorts: [KENYA],
    };
    const result = admitOfflineRecoverySupportClaims(
      before,
      [
        {
          profileId: PROFILE,
          countryCode: 'KE',
          institutionType: 'primary_day',
          operations: ['offline.preload', 'sync.conflict_read'],
          evidenceCohortId: KENYA.cohortId,
        },
      ],
      NOW,
      NOW,
    );
    expect(result.verdicts[0]).toEqual({
      accepted: true,
      operations: ['offline.preload', 'sync.conflict_read'],
    });
    expect(result.input.tuples.slice(0, kenyaTuples().length)).toEqual(
      kenyaTuples(),
    );
    expect(result.input.tuples.map((t) => t.operation)).toEqual([
      'offline.pack.list',
      'offline.preload',
      'sync.replay',
      'sync.conflict_read',
    ]);
  });

  it('a non-activating input refuses and admits nothing, with no bypass', () => {
    const input = { ...forgedInput(), activating: false };
    expect(runtimeAdmittedTuples(input)).toEqual([]);
    expect(refusedOfflineRecoveryTuples(input)).toEqual([]);
  });

  it('superseded cohorts stay visible as stale and are refused at the next boundary', async () => {
    const input: OfflineRecoveryPolicyInput = {
      ...forgedInput(),
      cohorts: [{ ...KENYA, supersededAt: NOW }],
    };
    expect(runtimeAdmittedTuples(input)).toEqual(kenyaTuples());
    const page = pageOfflineRecoveryAdmissions(input, 100, undefined, NOW);
    expect(page.data.every((row) => row.stale)).toBe(true);
    const error = await new ProfileAdmissionPolicy(
      prisma('KE', 'primary_day') as never,
      input,
      () => NOW,
    )
      .assertForActor('tenant-1', 'actor-1', 'offline.pack.list')
      .then(
        () => null,
        (e: { code?: string }) => e,
      );
    expect(error?.code).toBe(OFFLINE_RECOVERY_UNAVAILABLE.code);
  });

  it('the redacted denial reason names a refused claim without identifiers', () => {
    const base = kenyaTuples()[0];
    const input: OfflineRecoveryPolicyInput = {
      ...forgedInput(),
      tuples: [{ ...base, countryCode: 'UG', operation: 'sync.conflict_read' }],
    };
    expect(
      offlineRecoveryDenialReason(input, 'sync.conflict_read', 'tuple_absent'),
    ).toBe('claim_refused_cohort_country_mismatch');
    expect(
      offlineRecoveryDenialReason(
        forgedInput(),
        'offline.pack.list',
        'tuple_absent',
      ),
    ).toBe('tuple_absent');
  });
});
