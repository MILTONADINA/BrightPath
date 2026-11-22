/**
 * Review F5/F9 (INV-AUTHZ-041/042): admission reads its dependencies from
 * durable state (admitted artifacts, highest admitted profile sequence) and
 * writes manifest + audit (+ DISABLED activation) in one transaction.
 * Database enforcement of the same rules is proved against real Postgres in
 * supabase/migrations/tests/release_authority_control_plane.test.mjs.
 */
import type { PrismaService } from '../prisma/prisma.service';
import { sha256Digest } from './release-authority-canonical.helper';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { manifestDigest, type AdmissionContext } from './manifest-admission.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  signEnvelope,
  testArtifactBody,
  testBuildObservation,
  testProfileContract,
  testPolicy,
  testProfileBody,
  testSigner,
} from './testing/release-authority.fixtures';

const owner = testSigner('owner-1');
const ctx: AdmissionContext = {
  profile_contract: testProfileContract(),
  observed_build: testBuildObservation(),
  policy: testPolicy([{ signer: owner, roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'] }]),
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
};
const artifact = testArtifactBody();
const ARTIFACT = manifestDigest(artifact);
const intent = (id: string) => ({ intent_id: id, request_id: `req-${id}`, actor_ref: 'owner' });

type Row = Record<string, unknown>;
function fakeDb(loss: 'NONE' | 'LOST' | 'UNKNOWN' = 'NONE') {
  const db = { manifests: [] as Row[], audit: [] as Row[], activations: [] as Row[], fences: [] as Row[] };
  const tx = {
    release_authority_manifests: {
      findMany: async ({ where }: { where: Row }) => db.manifests.filter((m) => m.kind === where.kind && m.target_key === where.target_key),
      findFirst: async ({ where }: { where: Row }) =>
        db.manifests
          .filter((m) => m.kind === where.kind && m.target_key === where.target_key)
          .sort((a, b) => Number(b.sequence) - Number(a.sequence))[0] ?? null,
      create: async ({ data }: { data: Row }) => (db.manifests.push(data), data),
    },
    release_authority_audit: {
      findUnique: async ({ where }: { where: Row }) => db.audit.find((a) => a.intent_id === where.intent_id) ?? null,
      create: async ({ data }: { data: Row }) => { const r = { ...data, id: `a${db.audit.length}` }; db.audit.push(r); return r; },
    },
    release_authority_activations: { create: async ({ data }: { data: Row }) => (db.activations.push(data), data) },
    release_authority_fences: {
      findUnique: async () => db.fences[0] ?? null,
      create: async ({ data }: { data: Row }) => (db.fences.push(data), data),
    },
  };
  const prisma = {
    release_authority_audit: { findUnique: async (arg: { where: Row }) => {
      if (loss === 'UNKNOWN') throw new Error('lookup unavailable');
      return tx.release_authority_audit.findUnique(arg);
    } },
    $transaction: async (fn: (t: typeof tx) => unknown) => {
      const result = await fn(tx);
      if (loss !== 'NONE') throw new Error('response lost after possible commit');
      return result;
    },
  };
  return { db, store: new ReleaseAuthorityAdmissionStore(prisma as unknown as PrismaService) };
}

describe('RA-REV-F5/F9 durable admission', () => {
  it('admission response loss reconciles the original effect or returns indeterminate', async () => {
    const bytes = signEnvelope(artifact, [owner]);
    const lost = fakeDb('LOST');
    expect((await lost.store.admitArtifact(bytes, ctx, intent('lost'))).outcome).toBe('REPLAYED');
    expect(lost.db.audit).toHaveLength(1);
    const unknown = fakeDb('UNKNOWN');
    expect(await unknown.store.admitArtifact(bytes, ctx, intent('unknown'))).toEqual({ outcome: 'INDETERMINATE', intent_id: 'unknown' });
    expect(unknown.db.audit).toHaveLength(1);
  });
  it('D-CP-2 admission retries replay one effect; changed evidence or principal refuses', async () => {
    const { db, store } = fakeDb();
    const bytes = signEnvelope(artifact, [owner]);
    expect((await store.admitArtifact(bytes, ctx, intent('replay'))).outcome).toBe('ADMITTED');
    expect(await store.admitArtifact(bytes, ctx, { ...intent('replay'), request_id: 'second-attempt' })).toEqual({
      outcome: 'REPLAYED', manifest_digest: ARTIFACT, effect_id: db.audit[0].effect_id,
    });
    expect(await store.admitArtifact(bytes + ' ', ctx, intent('replay'))).toEqual({ outcome: 'REFUSED', findings: ['INTENT_CONFLICT'] });
    expect(await store.admitArtifact(bytes, ctx, { ...intent('replay'), actor_ref: 'other' })).toEqual({ outcome: 'REFUSED', findings: ['INTENT_CONFLICT'] });
    expect(await store.admitProfile(bytes, ctx, intent('replay'))).toEqual({ outcome: 'REFUSED', findings: ['INTENT_CONFLICT'] });
    expect(db.audit).toHaveLength(1);
    expect(db.manifests).toHaveLength(1);
  });
  it('RA-REV-F9-artifact an artifact admission writes its manifest and an ADMIT_ARTIFACT audit row', async () => {
    const { db, store } = fakeDb();
    expect((await store.admitArtifact(signEnvelope(artifact, [owner]), ctx, intent('a1'))).outcome).toBe('ADMITTED');
    expect(db.manifests).toHaveLength(1);
    expect(db.audit).toEqual([expect.objectContaining({ action: 'ADMIT_ARTIFACT', manifest_digest: ARTIFACT, to_state: 'ADMITTED' })]);
  });

  it('RA-REV-F5-artifact a profile for an artifact never admitted in the database is refused', async () => {
    const { db, store } = fakeDb();
    const out = await store.admitProfile(signEnvelope(testProfileBody(ARTIFACT), [owner]), ctx, intent('p1'));
    expect(out.outcome).toBe('REFUSED');
    expect(db.manifests).toHaveLength(0);
  });

  it('RA-REV-F5-prior the predecessor and sequence floor come from the database, not the caller', async () => {
    const { db, store } = fakeDb();
    await store.admitArtifact(signEnvelope(artifact, [owner]), ctx, intent('a1'));
    const first = testProfileBody(ARTIFACT, { sequence: 5 });
    expect((await store.admitProfile(signEnvelope(first, [owner]), ctx, intent('p1'))).outcome).toBe('ADMITTED');
    expect(db.activations).toEqual([expect.objectContaining({ state: 'DISABLED', row_version: 1 })]);
    // A replayed older sequence (no predecessor claimed) is refused.
    const older = testProfileBody(ARTIFACT, { profile_manifest_id: 'old', sequence: 4 });
    expect((await store.admitProfile(signEnvelope(older, [owner]), ctx, intent('p2'))).outcome).toBe('REFUSED');
    // The successor must name the durable predecessor.
    const wrongPred = testProfileBody(ARTIFACT, { profile_manifest_id: 'next', sequence: 6, predecessor_digest: null });
    expect((await store.admitProfile(signEnvelope(wrongPred, [owner]), ctx, intent('p3'))).outcome).toBe('REFUSED');
    const next = testProfileBody(ARTIFACT, { profile_manifest_id: 'next', sequence: 6, predecessor_digest: manifestDigest(first) });
    expect((await store.admitProfile(signEnvelope(next, [owner]), ctx, intent('p4'))).outcome).toBe('ADMITTED');
    expect(db.audit.filter((a) => a.action === 'ADMIT')).toHaveLength(2);
  });
});
