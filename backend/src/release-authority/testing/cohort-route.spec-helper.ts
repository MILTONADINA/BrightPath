import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import {
  manifestDigest,
  type AdmissionContext,
} from '../manifest-admission.helper';
import {
  canonicalJson,
  sha256Digest,
} from '../release-authority-canonical.helper';
import { COHORT_CHANGE_SCHEMA } from '../release-authority-control-document.helper';
import { deploymentTargetKey } from '../release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_OPS,
  TEST_TARGET,
  signEnvelope,
  testBaselineBody,
  testPolicy,
  testProfileBody,
  testSigner,
  withPrePrincipalOps,
} from './release-authority.fixtures';

const T = deploymentTargetKey(TEST_TARGET);
const root = testSigner('cohort-disposable-root');
const online = testSigner('cohort-disposable-online-owner');
const profiler = testSigner('cohort-disposable-profile-signer');
export const ctx: AdmissionContext = {
  policy: testPolicy([
    { signer: root, roles: ['OWNER_APPROVER', 'RECOVERY_ROOT'] },
    { signer: online, roles: ['OWNER_APPROVER'] },
    { signer: profiler, roles: ['PROFILE_SIGNER', 'ARTIFACT_SIGNER'] },
  ]),
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
};

const ART = sha256Digest('artifact');
const NOW = new Date('2026-06-02T00:00:00Z');
export const membership = (...tenants: string[]) =>
  canonicalJson(tenants.sort().map((t) => ({ school_id: null, tenant_id: t })));
export function doc(
  members: string,
  overrides: Record<string, unknown> = {},
  signers = [root],
) {
  return signEnvelope(
    {
      schema: COHORT_CHANGE_SCHEMA,
      target_key: T,
      cohort_id: 'pilot',
      expected_revision: 0,
      new_revision: 1,
      membership_digest: sha256Digest(members),
      ...overrides,
    },
    signers,
  );
}
/**
 * The target's ENABLED PUBLICATION baseline (the three only: ADR-007 section
 * 6, D10-3) and the STAGED pilot cohort profile (revision `rev`) serving
 * `cohortOps` plus the three.
 */
function profiles(cohortOps: string[], rev = 1) {
  const baseline = testBaselineBody(ART);
  const pilot = withPrePrincipalOps(
    testProfileBody(ART, {
      profile_manifest_id: 'pilot',
      sequence: 2,
      cohort: { cohort_id: 'pilot', revision: rev },
      enabled_operations: cohortOps,
    }),
  );
  const row = (body: typeof baseline, state: string) => ({
    activation: { manifest_digest: manifestDigest(body), target_key: T, state },
    manifest: {
      manifest_digest: manifestDigest(body),
      kind: 'PROFILE',
      cohort_id: body.cohort?.cohort_id ?? null,
      cohort_revision: body.cohort?.revision ?? null,
      effective_from: new Date(body.effective_from),
      effective_to: new Date(body.effective_to),
      enabled_operations: body.enabled_operations,
      sequence: BigInt(body.sequence),
      policy_digest: ctx.policy_digest,
      artifact_manifest_digest: ART,
      manifest_bytes: signEnvelope(body, [profiler]),
    },
  });
  return [row(baseline, 'ENABLED'), row(pilot, 'STAGED')];
}
type Row = Record<string, unknown>;
/** Predicate-aware transaction double; real parser, signatures and classifier run. */
export function fakeTx() {
  const live = profiles([TEST_OPS[0]]);
  const db = {
    fence: {
      target_key: T,
      generation: 5n,
      last_transition_at: new Date('2026-06-01Z'),
    },
    revisions: [] as Row[],
    written: [] as Row[],
  };
  const tx = asPrisma({
    $queryRaw: (sql: TemplateStringsArray) =>
      Promise.resolve(sql.join('?').includes('now()') ? [{ now: NOW }] : []),
    release_authority_audit: { findUnique: () => Promise.resolve(null) },
    release_authority_cohort_revisions: {
      findUnique: ({
        where,
      }: {
        where: { target_key_cohort_id_revision: Row };
      }) =>
        Promise.resolve(
          db.revisions.find(
            (r) => r.revision === where.target_key_cohort_id_revision.revision,
          ) ?? null,
        ),
      findFirst: () => Promise.resolve(db.revisions[0] ?? null),
      create: ({ data }: { data: Row }) => {
        db.revisions.push(data);
        return Promise.resolve(data);
      },
    },
    release_authority_fences: {
      findUnique: () => Promise.resolve({ ...db.fence }),
      updateMany: ({ where, data }: { where: Row; data: Row }) => {
        if (db.fence.generation !== where.generation)
          return Promise.resolve({ count: 0 });
        Object.assign(db.fence, data);
        return Promise.resolve({ count: 1 });
      },
    },
    release_authority_activations: {
      findMany: () => Promise.resolve(live.map((l) => l.activation)),
    },
    release_authority_manifests: {
      findMany: () => Promise.resolve(live.map((l) => l.manifest)),
    },
    release_authority_key_revocations: { findMany: () => Promise.resolve([]) },
    release_authority_cohort_assignments: {
      createMany: ({ data }: { data: Row[] }) => {
        db.written.push(...data);
        return Promise.resolve({ count: data.length });
      },
    },
  });
  return { db, tx };
}
