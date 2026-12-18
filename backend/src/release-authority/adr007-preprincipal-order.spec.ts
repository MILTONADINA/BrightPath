/**
 * ADR-007 section 6, T3 (iii) (TRUST-R4): "a cohort manifest's
 * `DISABLED → STAGED` transition is refused unless the baseline of the same
 * deployment target is `ENABLED` at that moment." Absent, not ENABLED, stale,
 * corrupt or ambiguous baselines refuse (build-list choice 5; "Missing,
 * corrupt, stale or ambiguous authority denies the dependent operation").
 * Signed TEST manifests only: keys are generated in memory per run.
 */
import type { PrismaService } from '../prisma/prisma.service';
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';
import type { ReleaseActivationState } from '../release-activation/release-activation-states';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  baselineOrderRefusal,
  requiresEnabledBaseline,
  type TransitionRequest,
} from './release-authority-transition.helper';
import {
  deploymentTargetKey,
  type ProfileManifestBody,
} from './release-authority.types';
import {
  TEST_TARGET,
  manifestDigest,
  ownerReceipt,
  signEnvelope,
  testBaselineBody,
  testPolicy,
  testProfileBody,
  testSigner,
} from './testing/release-authority.fixtures';

const T = deploymentTargetKey(TEST_TARGET);
const ART = `sha256:${'a'.repeat(64)}`;
const owner = testSigner('order-owner-1');
const stranger = testSigner('order-stranger-1');
const profileSigner = testSigner('order-profile-signer-1');
const POLICY = testPolicy([
  {
    signer: owner,
    roles: ['PROFILE_SIGNER', 'OWNER_APPROVER', 'RECOVERY_ROOT'],
  },
  { signer: profileSigner, roles: ['PROFILE_SIGNER'] },
]);
const NOW = new Date('2026-06-02T00:00:00Z');

const baselineBody = (over: Partial<ProfileManifestBody> = {}) =>
  testBaselineBody(ART, over);
const COHORT_BODY = testProfileBody(ART, {
  profile_manifest_id: 'pilot',
  sequence: 2,
  cohort: { cohort_id: 'pilot', revision: 1 },
});
const COHORT = manifestDigest(COHORT_BODY);

interface Row {
  manifest_digest: string;
  target_key: string;
  cohort_id: string | null;
  state: ReleaseActivationState;
  row_version: number;
  last_audit_id: string;
}
interface Stored {
  manifest_digest: string;
  kind: string;
  target_key: string;
  sequence: bigint;
  manifest_bytes: string;
}

/** One stored baseline: its activation row plus its signed bytes. */
function baseline(
  state: ReleaseActivationState,
  over: Partial<ProfileManifestBody> = {},
  signer = owner,
): { row: Row; stored: Stored } {
  const body = baselineBody(over);
  const digest = manifestDigest(body);
  return {
    row: {
      manifest_digest: digest,
      target_key: T,
      cohort_id: null,
      state,
      row_version: 3,
      last_audit_id: 'b0',
    },
    stored: {
      manifest_digest: digest,
      kind: 'PROFILE',
      target_key: T,
      sequence: 1n,
      manifest_bytes: signEnvelope(body, [signer]),
    },
  };
}

function fakeStore(
  baselines: { row: Row; stored: Stored }[],
  revoked: string[] = [],
  cohortRevision = 1,
) {
  const cohort: Row = {
    manifest_digest: COHORT,
    target_key: T,
    cohort_id: 'pilot',
    state: 'DISABLED',
    row_version: 1,
    last_audit_id: 'a0',
  };
  const rows = [cohort, ...baselines.map((b) => b.row)];
  const stored = new Map<string, Stored>(
    baselines.map((b) => [b.stored.manifest_digest, b.stored]),
  );
  stored.set(COHORT, {
    manifest_digest: COHORT,
    kind: 'PROFILE',
    target_key: T,
    sequence: 2n,
    manifest_bytes: signEnvelope(COHORT_BODY, [owner]),
  });
  const db = {
    fence: {
      target_key: T,
      generation: 0n,
      last_transition_at: new Date('2026-06-01T00:00:00Z'),
      max_enabled_sequence: 1n,
    },
    audit: [] as Record<string, unknown>[],
  };
  const tx = {
    $queryRaw: async () => [{ now: NOW }],
    release_authority_manifests: {
      findUnique: async ({ where }: { where: { manifest_digest: string } }) =>
        stored.get(where.manifest_digest) ?? null,
    },
    release_authority_activations: {
      findUnique: async ({ where }: { where: { manifest_digest: string } }) => {
        const row = rows.find(
          (r) => r.manifest_digest === where.manifest_digest,
        );
        return row ? { ...row } : null;
      },
      findMany: async ({
        where,
        take,
      }: {
        where: { target_key: string; cohort_id: null; state: string };
        take: number;
      }) =>
        rows
          .filter(
            (r) =>
              r.target_key === where.target_key &&
              r.cohort_id === where.cohort_id &&
              r.state === where.state,
          )
          .map((r) => ({ manifest_digest: r.manifest_digest }))
          .sort((a, b) => a.manifest_digest.localeCompare(b.manifest_digest))
          .slice(0, take),
      updateMany: async ({
        where,
        data,
      }: {
        where: { manifest_digest: string; state: string; row_version: number };
        data: { state: ReleaseActivationState };
      }) => {
        const row = rows.find(
          (r) => r.manifest_digest === where.manifest_digest,
        );
        if (
          !row ||
          row.state !== where.state ||
          row.row_version !== where.row_version
        )
          return { count: 0 };
        row.state = data.state;
        row.row_version += 1;
        return { count: 1 };
      },
    },
    release_authority_fences: {
      findUnique: async () => ({ ...db.fence }),
      updateMany: async ({
        where,
        data,
      }: {
        where: { generation: bigint };
        data: { generation: bigint };
      }) => {
        if (db.fence.generation !== where.generation) return { count: 0 };
        Object.assign(db.fence, data);
        return { count: 1 };
      },
    },
    release_authority_key_revocations: {
      findMany: async () => revoked.map((key_id) => ({ key_id })),
    },
    release_authority_cohort_revisions: {
      findFirst: async () => ({
        revision: cohortRevision,
        membership_digest: sha256Digest(
          canonicalJson([{ tenant_id: 'tenant-1', school_id: null }]),
        ),
      }),
    },
    release_authority_cohort_assignments: {
      findMany: async () => [{ tenant_id: 'tenant-1', school_id: null }],
    },
    release_authority_audit: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { ...data, id: `a${db.audit.length + 1}` };
        db.audit.push(row);
        return row;
      },
      findUnique: async () => null,
    },
  };
  const prisma = {
    ...tx,
    $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
  };
  return {
    db,
    cohort,
    store: new ReleaseAuthorityStore(prisma as never as PrismaService),
  };
}

const stage = (extra: Partial<TransitionRequest> = {}): TransitionRequest => ({
  target_key: T,
  manifest_digest: COHORT,
  from: 'DISABLED',
  to: 'STAGED',
  expected_row_version: 1,
  intent_id: 'intent-stage-pilot',
  request_id: 'req-1',
  actor_ref: 'owner',
  owner_receipt: ownerReceipt(owner, {
    target_key: T,
    manifest_digest: COHORT,
    from: 'DISABLED',
    to: 'STAGED',
    intent_id: 'intent-stage-pilot',
  }),
  ...extra,
});

it('INV-SEC-265 stale signed cohort revision cannot stage', async () => {
  const { store, db } = fakeStore([baseline('ENABLED')], [], 2);
  expect(await store.transition(stage(), POLICY)).toEqual({
    outcome: 'REFUSED',
    code: 'TAGGED_SCOPE_MISMATCH',
  });
  expect(db.audit).toHaveLength(0);
});

describe('T3 (iii) a cohort goes DISABLED -> STAGED only while its target baseline is ENABLED', () => {
  it.each([owner, profileSigner])(
    'stages the cohort when exactly one current, verifying baseline of this target is ENABLED (%#)',
    async (signer) => {
      const { store, db, cohort } = fakeStore([
        baseline('ENABLED', {}, signer),
      ]);
      expect(await store.transition(stage(), POLICY)).toEqual(
        expect.objectContaining({ outcome: 'COMMITTED', state: 'STAGED' }),
      );
      expect(cohort.state).toBe('STAGED');
      expect(db.audit).toHaveLength(1);
    },
  );

  const tenantFree = (state: ReleaseActivationState) =>
    baseline(state, {
      profile_manifest_id: 'tenant-free',
      scope: { kind: 'TENANT', tenant_id: 'tenant-1' },
    });

  it.each<ReleaseActivationState>([
    'DISABLED',
    'STAGED',
    'ENABLED',
    'SUSPENDED',
  ])(
    'review F6 (i): a cohort-free TENANT manifest (%s) is not a baseline, so it neither counts nor makes the ENABLED PUBLICATION baseline ambiguous',
    async (state) => {
      const { store, cohort, db } = fakeStore([
        baseline('ENABLED'),
        tenantFree(state),
      ]);
      expect(await store.transition(stage(), POLICY)).toEqual(
        expect.objectContaining({ outcome: 'COMMITTED', state: 'STAGED' }),
      );
      expect(cohort.state).toBe('STAGED');
      expect(db.audit).toHaveLength(1);
    },
  );

  const refusals: [string, () => ReturnType<typeof fakeStore>][] = [
    ['no baseline exists for the target', () => fakeStore([])],
    ['the baseline is DISABLED', () => fakeStore([baseline('DISABLED')])],
    ['the baseline is STAGED', () => fakeStore([baseline('STAGED')])],
    ['the baseline is SUSPENDED', () => fakeStore([baseline('SUSPENDED')])],
    [
      'the ENABLED baseline is stale (its window has ended)',
      () =>
        fakeStore([
          baseline('ENABLED', {
            effective_from: '2026-01-01T00:00:00.000Z',
            effective_to: '2026-06-01T00:00:00.000Z',
          }),
        ]),
    ],
    [
      'the ENABLED baseline is not yet effective',
      () =>
        fakeStore([
          baseline('ENABLED', {
            effective_from: '2026-07-01T00:00:00.000Z',
            effective_to: '2027-01-01T00:00:00.000Z',
          }),
        ]),
    ],
    [
      'the ENABLED baseline bytes are signed by a key outside the boot policy (corrupt)',
      () => fakeStore([baseline('ENABLED', {}, stranger)]),
    ],
    [
      'the ENABLED baseline signer was revoked at runtime for this target',
      () =>
        fakeStore(
          [baseline('ENABLED', {}, profileSigner)],
          [profileSigner.key_id],
        ),
    ],
    [
      'the only ENABLED cohort-free manifest is TENANT-scoped, not the PUBLICATION baseline (T1)',
      () =>
        fakeStore([
          baseline('ENABLED', {
            scope: { kind: 'TENANT', tenant_id: 'tenant-1' },
          }),
        ]),
    ],
    [
      "the ENABLED baseline's publication_id is not this target's key (T1)",
      () =>
        fakeStore([
          baseline('ENABLED', {
            scope: {
              kind: 'PUBLICATION',
              publication_id: 'self-hosted:other-instance:local-test',
            },
          }),
        ]),
    ],
    [
      'two ENABLED cohort-free manifests make the baseline ambiguous',
      () =>
        fakeStore([
          baseline('ENABLED'),
          baseline('ENABLED', { profile_manifest_id: 'baseline-2' }),
        ]),
    ],
  ];

  it.each(refusals)(
    'refuses the cohort and writes nothing when %s',
    async (_name, build) => {
      const { store, db, cohort } = build();
      expect(await store.transition(stage(), POLICY)).toEqual({
        outcome: 'REFUSED',
        code: 'FORBIDDEN_EDGE',
      });
      expect(cohort.state).toBe('DISABLED');
      expect(db.fence.generation).toBe(0n);
      expect(db.audit).toHaveLength(0);
    },
  );

  it('refuses when the stored baseline bytes no longer hash to the stored digest', async () => {
    const enabled = baseline('ENABLED');
    enabled.stored.manifest_bytes = signEnvelope(
      baselineBody({ profile_manifest_id: 'altered' }),
      [owner],
    );
    const { store, db } = fakeStore([enabled]);
    expect(await store.transition(stage(), POLICY)).toEqual({
      outcome: 'REFUSED',
      code: 'FORBIDDEN_EDGE',
    });
    expect(db.audit).toHaveLength(0);
  });

  it('keeps the existing receipt refusal first: no receipt is still OWNER_RECEIPT_REQUIRED', async () => {
    const { store } = fakeStore([]);
    expect(
      await store.transition(stage({ owner_receipt: null }), POLICY),
    ).toEqual({ outcome: 'REFUSED', code: 'OWNER_RECEIPT_REQUIRED' });
  });

  it('applies only to a cohort manifest leaving DISABLED for STAGED', () => {
    expect(requiresEnabledBaseline('DISABLED', 'STAGED', 'pilot')).toBe(true);
    expect(requiresEnabledBaseline('DISABLED', 'STAGED', null)).toBe(false);
    expect(requiresEnabledBaseline('STAGED', 'DISABLED', 'pilot')).toBe(false);
    expect(requiresEnabledBaseline('DISABLED', 'REVOKED', 'pilot')).toBe(false);
  });

  it('the baseline must carry this exact deployment-target key and no cohort', () => {
    const body = baselineBody();
    expect(baselineOrderRefusal(T, [body], NOW)).toBeNull();
    expect(
      baselineOrderRefusal(
        T,
        [
          baselineBody({
            target: { ...TEST_TARGET, environment: 'other-environment' },
          }),
        ],
        NOW,
      ),
    ).toBe('FORBIDDEN_EDGE');
    expect(
      baselineOrderRefusal(
        T,
        [baselineBody({ cohort: { cohort_id: 'pilot', revision: 1 } })],
        NOW,
      ),
    ).toBe('FORBIDDEN_EDGE');
    // T1: the baseline's PUBLICATION value is this target's key.
    expect(
      baselineOrderRefusal(
        T,
        [baselineBody({ scope: { kind: 'TENANT', tenant_id: 'tenant-1' } })],
        NOW,
      ),
    ).toBe('FORBIDDEN_EDGE');
    expect(
      baselineOrderRefusal(
        T,
        [baselineBody({ scope: { kind: 'PUBLICATION', publication_id: 'x' } })],
        NOW,
      ),
    ).toBe('FORBIDDEN_EDGE');
    expect(baselineOrderRefusal(T, [null], NOW)).toBe('FORBIDDEN_EDGE');
    expect(baselineOrderRefusal(T, [], NOW)).toBe('FORBIDDEN_EDGE');
    expect(baselineOrderRefusal(T, [body, body], NOW)).toBe('FORBIDDEN_EDGE');
    expect(
      baselineOrderRefusal(
        T,
        [baselineBody({ effective_from: 'not-a-date' })],
        NOW,
      ),
    ).toBe('FORBIDDEN_EDGE');
  });
});
