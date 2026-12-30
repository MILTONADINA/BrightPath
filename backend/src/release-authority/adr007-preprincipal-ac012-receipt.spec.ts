/**
 * ADR-007 AC-012 as amended by TRUST-R4 (T5): "no manifest reaches `ENABLED`
 * in any environment (production, pilot, staging or practice) without that
 * manifest's own written live-activation receipt from the owner". This
 * change adds no path around that receipt: the existing refusal still holds
 * for the baseline and for a cohort on every environment name, on both
 * deployment-target kinds. Signed TEST receipts only (in-memory keys).
 */
import type { PrismaService } from '../prisma/prisma.service';
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';
import { responseFixture } from './testing/response-evidence.fixtures';
import type { ReleaseActivationState } from '../release-activation/release-activation-states';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import type { TransitionRequest } from './release-authority-transition.helper';
import {
  deploymentTargetKey,
  type DeploymentTarget,
} from './release-authority.types';
import {
  manifestDigest,
  ownerReceipt,
  signEnvelope,
  testBaselineBody,
  testPolicy,
  testProfileBody,
  testSigner,
} from './testing/release-authority.fixtures';

const root = testSigner('ac012-root-1');
const online = testSigner('ac012-online-owner-1');
const POLICY = testPolicy([
  {
    signer: root,
    roles: ['PROFILE_SIGNER', 'OWNER_APPROVER', 'RECOVERY_ROOT'],
  },
  { signer: online, roles: ['OWNER_APPROVER'] },
]);
const ART = `sha256:${'a'.repeat(64)}`;
const ENVIRONMENTS = ['production', 'pilot', 'staging', 'practice', 'preview'];
const TARGETS: DeploymentTarget[] = ENVIRONMENTS.flatMap((environment) => [
  { kind: 'VERCEL', project_id: 'prj_test', environment },
  { kind: 'SELF_HOSTED', instance_id: 'instance-1', environment },
]);

/** One target holding an ENABLED baseline and the manifest under test. */
function world(
  target: DeploymentTarget,
  subject: { cohort_id: string | null; state: ReleaseActivationState },
  response = responseFixture(target),
  cohortStore:
    | 'present'
    | 'missing-revision'
    | 'missing-members'
    | 'mismatched-cohort' = 'present',
) {
  const key = deploymentTargetKey(target);
  const baselineBody = testBaselineBody(ART, { target });
  const subjectBody = subject.cohort_id
    ? testProfileBody(ART, {
        target,
        sequence: 2,
        profile_manifest_id: 'subject',
        cohort: subject.cohort_id
          ? {
              cohort_id:
                cohortStore === 'mismatched-cohort'
                  ? 'other-cohort'
                  : subject.cohort_id,
              revision: 1,
            }
          : null,
      })
    : { ...response.body, sequence: 2, profile_manifest_id: 'subject' };
  const rows = [
    {
      manifest_digest: manifestDigest(baselineBody),
      target_key: key,
      cohort_id: null,
      state: 'ENABLED',
      row_version: 3,
    },
    {
      manifest_digest: manifestDigest(subjectBody),
      target_key: key,
      cohort_id: subject.cohort_id,
      state: subject.state,
      row_version: 1,
    },
  ];
  const stored = new Map(
    [baselineBody, subjectBody].map((body, i) => [
      manifestDigest(body),
      {
        manifest_digest: manifestDigest(body),
        kind: 'PROFILE',
        target_key: key,
        sequence: BigInt(i + 1),
        manifest_bytes: signEnvelope(body, [root]),
      },
    ]),
  );
  const db = { generation: 0n, audit: 0 };
  const tx = {
    $queryRaw: async () => [{ now: new Date('2026-06-02T00:00:00Z') }],
    release_authority_manifests: {
      findUnique: async ({ where }: { where: { manifest_digest: string } }) =>
        stored.get(where.manifest_digest) ?? null,
    },
    release_authority_activations: {
      findUnique: async ({ where }: { where: { manifest_digest: string } }) =>
        rows.find((r) => r.manifest_digest === where.manifest_digest) ?? null,
      findMany: async ({
        where,
      }: {
        where: { target_key: string; cohort_id: null; state: string };
      }) =>
        rows
          .filter(
            (r) =>
              r.target_key === where.target_key &&
              r.cohort_id === where.cohort_id &&
              r.state === where.state,
          )
          .map((r) => ({ manifest_digest: r.manifest_digest })),
      updateMany: async () => ({ count: 1 }),
    },
    release_authority_fences: {
      findUnique: async () => ({
        target_key: key,
        generation: db.generation,
        last_transition_at: new Date('2026-06-01T00:00:00Z'),
        max_enabled_sequence: 1n,
      }),
      updateMany: async () => {
        db.generation += 1n;
        return { count: 1 };
      },
    },
    release_authority_key_revocations: { findMany: async () => [] },
    release_authority_cohort_revisions: {
      findFirst: async () =>
        cohortStore === 'missing-revision' || !subjectBody.cohort
          ? null
          : {
              target_key: key,
              cohort_id: subjectBody.cohort.cohort_id,
              revision: subjectBody.cohort.revision,
              membership_digest: sha256Digest(
                canonicalJson([
                  {
                    tenant_id:
                      subjectBody.scope.kind === 'PUBLICATION'
                        ? null
                        : subjectBody.scope.tenant_id,
                    school_id:
                      subjectBody.scope.kind === 'SCHOOL'
                        ? subjectBody.scope.leaf_school_id
                        : null,
                  },
                ]),
              ),
            },
    },
    release_authority_cohort_assignments: {
      findMany: async () =>
        cohortStore === 'missing-members' ||
        !subjectBody.cohort ||
        subjectBody.scope.kind === 'PUBLICATION'
          ? []
          : [
              {
                target_key: key,
                cohort_id: subjectBody.cohort.cohort_id,
                revision: subjectBody.cohort.revision,
                tenant_id: subjectBody.scope.tenant_id,
                school_id:
                  subjectBody.scope.kind === 'SCHOOL'
                    ? subjectBody.scope.leaf_school_id
                    : null,
                effective_from: new Date('2026-06-01T00:00:00Z'),
                effective_to: new Date('9999-12-31T00:00:00Z'),
              },
            ],
    },
    release_authority_audit: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        db.audit += 1;
        return { ...data, id: `a${db.audit}` };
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
    key,
    digest: manifestDigest(subjectBody),
    contract: response.contract,
    store: new ReleaseAuthorityStore(prisma as never as PrismaService),
  };
}

function request(
  w: ReturnType<typeof world>,
  from: ReleaseActivationState,
  to: ReleaseActivationState,
  receipt: string | null,
): TransitionRequest {
  return {
    target_key: w.key,
    manifest_digest: w.digest,
    from,
    to,
    expected_row_version: 1,
    intent_id: `intent-${from}-${to}`,
    request_id: 'req-1',
    actor_ref: 'owner',
    owner_receipt: receipt,
  };
}

const receiptFor = (
  w: ReturnType<typeof world>,
  from: string,
  to: string,
  signer = root,
  targetKey = w.key,
) =>
  ownerReceipt(signer, {
    target_key: targetKey,
    manifest_digest: w.digest,
    from,
    to,
    intent_id: `intent-${from}-${to}`,
  });

describe.each(['STAGED', 'SUSPENDED'] as const)('T2 %s -> ENABLED', (from) => {
  it.each([
    'missing',
    'other-artifact',
    'stale',
    'wrong-kind',
    'missing-binding',
  ] as const)(
    'refuses %s proof without changing fence/audit',
    async (variant) => {
      const w = world(TARGETS[0], { cohort_id: null, state: from });
      const contract = structuredClone(w.contract);
      const proof = contract.pre_principal_response_proof;
      if (!proof) throw new Error('producer returned no fixture proof');
      if (variant === 'missing') delete contract.pre_principal_response_proof;
      if (variant === 'other-artifact') proof.artifact_manifest_digest = ART;
      if (variant === 'stale')
        contract.evidence = {
          ...contract.evidence,
          [proof.evidence_digest]: {
            effective_from: '2025-01-01',
            effective_to: '2025-02-01',
          },
        };
      if (variant === 'wrong-kind')
        Reflect.set(proof, 'kind', 'unrecognized-proof');
      if (variant === 'missing-binding')
        contract.bindings = contract.bindings.slice(1);
      expect(
        await w.store.transition(
          request(w, from, 'ENABLED', receiptFor(w, from, 'ENABLED')),
          POLICY,
          contract,
        ),
      ).toEqual({ outcome: 'REFUSED', code: 'FORBIDDEN_EDGE' });
      expect(w.db).toEqual({ generation: 0n, audit: 0 });
    },
  );

  it('userId in a built artifact yields no producer evidence and refuses enablement', async () => {
    const bad = responseFixture(TARGETS[0], true);
    expect(bad.proof).toBeNull();
    expect(bad.error).toBe('PRE_PRINCIPAL_RESPONSE_RULE:login');
    const w = world(TARGETS[0], { cohort_id: null, state: from }, bad);
    expect(
      await w.store.transition(
        request(w, from, 'ENABLED', receiptFor(w, from, 'ENABLED')),
        POLICY,
        w.contract,
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'FORBIDDEN_EDGE' });
    expect(w.db).toEqual({ generation: 0n, audit: 0 });
  });
});

describe.each(TARGETS.map((t) => [deploymentTargetKey(t), t] as const))(
  'AC-012 on %s: no manifest reaches ENABLED without its own owner receipt',
  (_key, target) => {
    it.each(['STAGED', 'SUSPENDED'] as const)(
      'the baseline %s -> ENABLED is refused without a receipt, with an online-key receipt and with another target receipt',
      async (from) => {
        const bad = (w: ReturnType<typeof world>) => [
          null,
          receiptFor(w, from, 'ENABLED', online),
          receiptFor(w, from, 'ENABLED', root, `${w.key}:other`),
          receiptFor(w, 'DISABLED', 'STAGED'),
        ];
        for (const index of [0, 1, 2, 3]) {
          const w = world(target, { cohort_id: null, state: from });
          expect(
            await w.store.transition(
              request(w, from, 'ENABLED', bad(w)[index]),
              POLICY,
            ),
          ).toEqual({ outcome: 'REFUSED', code: 'OWNER_RECEIPT_REQUIRED' });
          expect(w.db).toEqual({ generation: 0n, audit: 0 });
        }
        const w = world(target, { cohort_id: null, state: from });
        expect(
          (
            await w.store.transition(
              request(w, from, 'ENABLED', receiptFor(w, from, 'ENABLED')),
              POLICY,
              w.contract,
            )
          ).outcome,
        ).toBe('COMMITTED');
      },
    );

    it('a cohort never reaches ENABLED, even with a valid owner receipt', async () => {
      const w = world(target, { cohort_id: 'pilot', state: 'STAGED' });
      expect(
        await w.store.transition(
          request(w, 'STAGED', 'ENABLED', receiptFor(w, 'STAGED', 'ENABLED')),
          POLICY,
        ),
      ).toEqual({ outcome: 'REFUSED', code: 'COHORT_CANNOT_BE_BASELINE' });
      expect(w.db).toEqual({ generation: 0n, audit: 0 });
    });

    it('a cohort DISABLED -> STAGED still needs its owner receipt while the baseline is ENABLED', async () => {
      const w = world(target, { cohort_id: 'pilot', state: 'DISABLED' });
      expect(
        await w.store.transition(
          request(w, 'DISABLED', 'STAGED', null),
          POLICY,
        ),
      ).toEqual({ outcome: 'REFUSED', code: 'OWNER_RECEIPT_REQUIRED' });
      expect(w.db).toEqual({ generation: 0n, audit: 0 });
      const ok = world(target, { cohort_id: 'pilot', state: 'DISABLED' });
      expect(
        (
          await ok.store.transition(
            request(
              ok,
              'DISABLED',
              'STAGED',
              receiptFor(ok, 'DISABLED', 'STAGED'),
            ),
            POLICY,
          )
        ).outcome,
      ).toBe('COMMITTED');
    });

    it.each(['missing-revision', 'missing-members'] as const)(
      'a cohort with %s receives a typed refusal without changing fence/audit',
      async (missing) => {
        const w = world(
          target,
          { cohort_id: 'pilot', state: 'DISABLED' },
          responseFixture(target),
          missing,
        );
        expect(
          await w.store.transition(
            request(
              w,
              'DISABLED',
              'STAGED',
              receiptFor(w, 'DISABLED', 'STAGED'),
            ),
            POLICY,
          ),
        ).toEqual({ outcome: 'REFUSED', code: 'TAGGED_SCOPE_MISMATCH' });
        expect(w.db).toEqual({ generation: 0n, audit: 0 });
      },
    );

    it('a signed cohort different from the activation refuses before audit or fence effects', async () => {
      const w = world(
        target,
        { cohort_id: 'pilot', state: 'DISABLED' },
        responseFixture(target),
        'mismatched-cohort',
      );
      expect(
        await w.store.transition(
          request(w, 'DISABLED', 'STAGED', receiptFor(w, 'DISABLED', 'STAGED')),
          POLICY,
        ),
      ).toEqual({ outcome: 'REFUSED', code: 'TAGGED_SCOPE_MISMATCH' });
      expect(w.db).toEqual({ generation: 0n, audit: 0 });
    });

    it('a publication contract cannot authorize cohort staging', async () => {
      const w = world(target, { cohort_id: 'pilot', state: 'DISABLED' });
      expect(
        await w.store.transition(
          request(w, 'DISABLED', 'STAGED', receiptFor(w, 'DISABLED', 'STAGED')),
          POLICY,
          w.contract,
        ),
      ).toEqual({ outcome: 'REFUSED', code: 'TAGGED_SCOPE_MISMATCH' });
      expect(w.db).toEqual({ generation: 0n, audit: 0 });
    });
  },
);
