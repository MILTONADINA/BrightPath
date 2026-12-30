/**
 * ADR-007 section 6 containment at cohort admission (TRUST-R4 T3 (ii)/(iii),
 * build-list choice 5): "admission checks that a cohort manifest's enabled set
 * contains the publication baseline's `PUBLICATION` set", and with no
 * admitted baseline for the target the cohort is refused. Signed TEST
 * manifests only: every key is generated in memory per run.
 */
import type { Prisma } from '@prisma/client';
import {
  admitProfileManifest,
  manifestDigest,
  type AdmissionContext,
} from './manifest-admission.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { admittedCohortBaseline } from './release-authority-cohort-baseline.helper';
import {
  deploymentTargetKey,
  type ProfileManifestBody,
} from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_OPS,
  TEST_PRE_PRINCIPAL_OPS,
  TEST_TARGET,
  signEnvelope,
  testArtifactBody,
  testPolicy,
  testProfileBody,
  testProfileContract,
  testSigner,
  withPrePrincipalContract,
  withPrePrincipalOps,
} from './testing/release-authority.fixtures';

const T = deploymentTargetKey(TEST_TARGET);
const profileSigner = testSigner('containment-profile-1');
const stranger = testSigner('containment-stranger-1');
const policy = testPolicy([
  { signer: profileSigner, roles: ['PROFILE_SIGNER'] },
]);
const ctx: AdmissionContext = {
  profile_contract: withPrePrincipalContract(testProfileContract()),
  policy,
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
};
const ART = manifestDigest(testArtifactBody());
const ADMITTED = new Set([ART]);
const PUBLICATION = { kind: 'PUBLICATION', publication_id: T } as const;

// Every cohort and baseline lists sign-in, refresh and logout (T3 (ii)).
const cohortBytes = (over: Partial<ProfileManifestBody> = {}) =>
  signEnvelope(
    withPrePrincipalOps(
      testProfileBody(ART, {
        profile_manifest_id: 'pilot',
        cohort: { cohort_id: 'pilot', revision: 1 },
        ...over,
      }),
    ),
    [profileSigner],
  );
const baselineBody = (over: Partial<ProfileManifestBody> = {}) =>
  testProfileBody(ART, {
    profile_manifest_id: 'baseline',
    scope: PUBLICATION,
    dependencies: {},
    ...over,
    enabled_operations: [
      ...(over.enabled_operations ?? [TEST_OPS[0]]),
      ...TEST_PRE_PRINCIPAL_OPS,
    ],
  });
const findings = (
  bytes: string,
  baseline: ProfileManifestBody | null | undefined,
) => {
  const verdict =
    baseline === undefined
      ? admitProfileManifest(bytes, ctx, ADMITTED, null)
      : admitProfileManifest(bytes, ctx, ADMITTED, null, baseline);
  return verdict.ok ? [] : verdict.findings;
};

describe('cohort admission is checked against the admitted baseline of its target', () => {
  it('admits a cohort whose enabled set contains the PUBLICATION baseline set', () => {
    expect(findings(cohortBytes(), baselineBody())).toEqual([]);
  });

  it('refuses a cohort when no baseline is admitted (absent, ambiguous or unverifiable reads as null)', () => {
    expect(findings(cohortBytes(), null)).toEqual([
      'COHORT_BASELINE_UNRESOLVED',
    ]);
    // A caller that supplies no baseline is refused too: denial is the default.
    expect(findings(cohortBytes(), undefined)).toEqual([
      'COHORT_BASELINE_UNRESOLVED',
    ]);
  });

  it.each<[string, Partial<ProfileManifestBody>]>([
    [
      'stale (its window has ended)',
      {
        effective_from: '2026-01-01T00:00:00.000Z',
        effective_to: '2026-05-01T00:00:00.000Z',
      },
    ],
    [
      'of another deployment target',
      { target: { ...TEST_TARGET, environment: 'other-environment' } },
    ],
    [
      'itself a cohort manifest',
      { cohort: { cohort_id: 'other', revision: 1 } },
    ],
  ])('refuses a cohort whose only baseline is %s', (_name, over) => {
    expect(findings(cohortBytes(), baselineBody(over))).toEqual([
      'COHORT_BASELINE_UNRESOLVED',
    ]);
  });

  it('refuses a cohort that lacks any operation of the PUBLICATION baseline set', () => {
    const baseline = baselineBody({
      enabled_operations: [TEST_OPS[0], TEST_OPS[2]],
    });
    expect(findings(cohortBytes(), baseline)).toEqual([
      `COHORT_BASELINE_NOT_CONTAINED:${TEST_OPS[2]}`,
    ]);
    expect(
      findings(
        cohortBytes({
          enabled_operations: [TEST_OPS[1]],
          dependencies: {},
          credential_channels: { [TEST_OPS[1]]: ['BFF_SESSION'] },
          evidence_bindings: testProfileContract()
            .bindings.slice(1, 2)
            .map((b) => ({ ...b })),
        }),
        baseline,
      ),
    ).toEqual(
      expect.arrayContaining([
        `COHORT_BASELINE_NOT_CONTAINED:${TEST_OPS[0]}`,
        `COHORT_BASELINE_NOT_CONTAINED:${TEST_OPS[2]}`,
      ]),
    );
  });

  it('a cohort-free candidate needs no baseline', () => {
    expect(
      findings(signEnvelope(testProfileBody(ART), [profileSigner]), undefined),
    ).toEqual([]);
  });
});

/** A transaction fake holding activation rows and stored manifests. */
function fakeTx(
  rows: { manifest_digest: string; cohort_id: string | null; state: string }[],
  stored: Map<
    string,
    { kind: string; target_key: string; manifest_bytes: string }
  >,
  revoked: string[] = [],
) {
  const reads = { activations: 0 };
  const tx = {
    release_authority_activations: {
      findMany: async ({
        where,
        take,
      }: {
        where: {
          target_key: string;
          cohort_id: null;
          state: { in: string[] };
        };
        take: number;
      }) => {
        reads.activations += 1;
        return rows
          .filter(
            (r) =>
              where.target_key === T &&
              r.cohort_id === where.cohort_id &&
              where.state.in.includes(r.state),
          )
          .map((r) => ({ manifest_digest: r.manifest_digest }))
          .slice(0, take);
      },
    },
    release_authority_manifests: {
      findUnique: async ({ where }: { where: { manifest_digest: string } }) => {
        const s = stored.get(where.manifest_digest);
        return s ? { ...s, manifest_digest: where.manifest_digest } : null;
      },
    },
    release_authority_key_revocations: {
      findMany: async () => revoked.map((key_id) => ({ key_id })),
    },
  };
  return { reads, tx: tx as never as Prisma.TransactionClient };
}

describe('the store reads the one admitted baseline inside the admission transaction', () => {
  const body = baselineBody();
  const digest = manifestDigest(body);
  const signed = (signer = profileSigner) =>
    new Map([
      [
        digest,
        {
          kind: 'PROFILE',
          target_key: T,
          manifest_bytes: signEnvelope(body, [signer]),
        },
      ],
    ]);
  const one = [{ manifest_digest: digest, cohort_id: null, state: 'DISABLED' }];

  it('returns the verified body of the one non-terminal cohort-free manifest', async () => {
    const { tx } = fakeTx(one, signed());
    expect(await admittedCohortBaseline(tx, T, policy, cohortBytes())).toEqual(
      body,
    );
  });

  describe('review F6 (i): only a verified PUBLICATION-scoped manifest is a baseline', () => {
    const tenantBody = baselineBody({
      profile_manifest_id: 'tenant-free',
      scope: { kind: 'TENANT', tenant_id: 'tenant-1' },
    });
    const tenantDigest = manifestDigest(tenantBody);
    const withTenant = (signer = profileSigner) =>
      new Map([
        ...signed(),
        [
          tenantDigest,
          {
            kind: 'PROFILE',
            target_key: T,
            manifest_bytes: signEnvelope(tenantBody, [signer]),
          },
        ],
      ]);
    const tenantRow = (state: string) => ({
      manifest_digest: tenantDigest,
      cohort_id: null,
      state,
    });

    it.each(['DISABLED', 'STAGED', 'ENABLED', 'SUSPENDED'])(
      'a cohort-free TENANT manifest (%s) beside the baseline neither counts nor makes it ambiguous',
      async (state) => {
        const { tx } = fakeTx([...one, tenantRow(state)], withTenant());
        expect(
          await admittedCohortBaseline(tx, T, policy, cohortBytes()),
        ).toEqual(body);
      },
    );

    it('a cohort-free TENANT manifest alone is no baseline', async () => {
      const { tx } = fakeTx([tenantRow('ENABLED')], withTenant());
      expect(
        await admittedCohortBaseline(tx, T, policy, cohortBytes()),
      ).toBeNull();
    });

    it('two PUBLICATION baselines are still ambiguous beside a TENANT one', async () => {
      const second = baselineBody({ profile_manifest_id: 'baseline-2' });
      const secondDigest = manifestDigest(second);
      const stored = withTenant();
      stored.set(secondDigest, {
        kind: 'PROFILE',
        target_key: T,
        manifest_bytes: signEnvelope(second, [profileSigner]),
      });
      const { tx } = fakeTx(
        [
          ...one,
          tenantRow('ENABLED'),
          { manifest_digest: secondDigest, cohort_id: null, state: 'ENABLED' },
        ],
        stored,
      );
      expect(
        await admittedCohortBaseline(tx, T, policy, cohortBytes()),
      ).toBeNull();
    });

    it('more cohort-free rows than a baseline question can hold fails closed', async () => {
      const many = Array.from({ length: 65 }, (_, i) => ({
        manifest_digest: `sha256:many-${i}`,
        cohort_id: null,
        state: 'DISABLED',
      }));
      const { tx } = fakeTx([...one, ...many], signed());
      expect(
        await admittedCohortBaseline(tx, T, policy, cohortBytes()),
      ).toBeNull();
    });

    it('a cohort-free row whose bytes do not verify cannot be shown to be another scope: it reads null (fail closed)', async () => {
      const { tx } = fakeTx(
        [...one, tenantRow('ENABLED')],
        withTenant(stranger),
      );
      expect(
        await admittedCohortBaseline(tx, T, policy, cohortBytes()),
      ).toBeNull();
    });
  });

  it.each<[string, () => ReturnType<typeof fakeTx>]>([
    ['no baseline row', () => fakeTx([], signed())],
    [
      'only a terminal baseline row',
      () => fakeTx([{ ...one[0], state: 'REVOKED' }], signed()),
    ],
    [
      'two cohort-free rows (ambiguous)',
      () =>
        fakeTx(
          [
            ...one,
            {
              manifest_digest: 'sha256:other',
              cohort_id: null,
              state: 'ENABLED',
            },
          ],
          signed(),
        ),
    ],
    [
      'bytes signed outside the boot policy',
      () => fakeTx(one, signed(stranger)),
    ],
    [
      'a signer revoked at runtime for this target',
      () => fakeTx(one, signed(), [profileSigner.key_id]),
    ],
    ['no stored manifest for the row', () => fakeTx(one, new Map())],
  ])('reads null for %s', async (_name, build) => {
    const { tx } = build();
    expect(
      await admittedCohortBaseline(tx, T, policy, cohortBytes()),
    ).toBeNull();
  });

  it('reads nothing for a cohort-free candidate', async () => {
    const { tx, reads } = fakeTx(one, signed());
    expect(
      await admittedCohortBaseline(
        tx,
        T,
        policy,
        signEnvelope(testProfileBody(ART), [profileSigner]),
      ),
    ).toBeNull();
    expect(reads.activations).toBe(0);
  });
});
