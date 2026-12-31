// J200 persistence proof (Feature 80 FR-023 / FR-024): replay EVERY committed
// migration into an in-process PostgreSQL and write release_evidence the way the
// recording service does. Run from the repository root:
//   node --test docs/evidence/auth-release-evidence-probe.test.mjs
// Mutations that must turn it red:
//   PROBE_UPTO=20261229214359_before.sql   (the chain without the lifecycle file)
//   PROBE_MUTATE=drop_guards               (the append-only and lineage triggers removed)
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const MIGRATION = '20261229225900_release_evidence_lifecycle.sql';
const RELEASE = '1'.repeat(64);
const ARTIFACT = 'a'.repeat(64);
const PRODUCER = '55555555-5555-4555-8555-555555555555';
let db;
let replay;
let serial = 0;
const uuid = () => `00000000-0000-4000-8000-${String((serial += 1)).padStart(12, '0')}`;

before(async () => {
  replay = await replayChain(fileURLToPath(new URL('../../supabase/migrations', import.meta.url)), {
    upTo: process.env.PROBE_UPTO,
  });
  db = replay.db;
  if (process.env.PROBE_MUTATE === 'drop_guards') {
    for (const name of ['append_only', 'no_truncate', 'lineage']) {
      await db.exec(`DROP TRIGGER release_evidence_${name} ON public.release_evidence`);
    }
  }
});
after(async () => db?.close());

async function append(over = {}) {
  const row = {
    artifact_digest: ARTIFACT,
    surface: 'backend',
    tree_hash: 'c'.repeat(40),
    catalogue_digest: 'b'.repeat(64),
    kind: 'SCAN',
    result: 'PASS',
    population_count: 3,
    release_manifest_digest: RELEASE,
    recorded_by: PRODUCER,
    recorded_by_kind: 'RELEASE_PIPELINE',
    intent_id: uuid(),
    request_digest: 'd'.repeat(64),
    supersedes_id: null,
    ...over,
  };
  const keys = Object.keys(row);
  const result = await db.query(
    `INSERT INTO public.release_evidence (${keys.join(', ')})
     VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id, captured_at`,
    keys.map((k) => row[k]),
  );
  return result.rows[0];
}
const count = async () =>
  (await db.query('SELECT count(*)::int AS n FROM public.release_evidence')).rows[0].n;

test('the lifecycle migration replays cleanly on the whole chain', () => {
  assert.ok(replay.files.includes(MIGRATION), 'lifecycle migration not replayed');
  assert.deepEqual(replay.failures.filter((f) => f.file === MIGRATION), []);
});

test('AC2 a recorded append takes the database time, not the caller time', async () => {
  const row = await append({ kind: 'SBOM', captured_at: '2000-01-01T00:00:00Z' });
  assert.ok(row.captured_at.getUTCFullYear() > 2000);
});

test('AC2 a second row for the same intent and a partial provenance are refused', async () => {
  const intent = uuid();
  await append({ kind: 'HEADERS', intent_id: intent });
  const before = await count();
  await assert.rejects(append({ kind: 'HEADERS', intent_id: intent }), /release_evidence_intent_key/);
  await assert.rejects(append({ recorded_by: null }), /release_evidence_recorded_check/);
  await assert.rejects(append({ recorded_by_kind: 'SCHOOL_ADMIN' }), /recorder_kind_check/);
  assert.equal(await count(), before);
});

test('AC2 the audit fact written in the same transaction is accepted', async () => {
  const { id } = await append({ kind: 'DEPLOYMENT', surface: 'marketing' });
  await db.query(
    `INSERT INTO public.control_plane_audit_facts (action, resource_type, resource_id, outcome_code, actor_id, details)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    ['release.evidence.recorded', 'release_evidence', id, 'RECORDED', PRODUCER, { kind: 'DEPLOYMENT', result: 'PASS' }],
  );
});

test('AC3 update, delete and truncate are refused', async () => {
  const { id } = await append();
  await assert.rejects(db.query(`UPDATE public.release_evidence SET result = 'FAIL' WHERE id = $1`, [id]), /append-only/);
  await assert.rejects(db.query('DELETE FROM public.release_evidence WHERE id = $1', [id]), /append-only/);
  await assert.rejects(db.exec('TRUNCATE public.release_evidence'), /append-only/);
});

test('AC3 a correction keeps its lineage and only the newest record is superseded once', async () => {
  const first = await append({ kind: 'PROVENANCE' });
  const second = await append({ kind: 'PROVENANCE', result: 'FAIL', supersedes_id: first.id });
  const lineage = await db.query('SELECT supersedes_id FROM public.release_evidence WHERE id = $1', [second.id]);
  assert.equal(lineage.rows[0].supersedes_id, first.id);
  const refused = /release evidence lineage|release_evidence_supersedes_key/;
  await assert.rejects(append({ kind: 'PROVENANCE', supersedes_id: first.id }), refused);
  await assert.rejects(append({ kind: 'SCAN', supersedes_id: second.id }), refused);
  await assert.rejects(append({ kind: 'PROVENANCE', surface: 'portal', supersedes_id: second.id }), refused);
  await assert.rejects(
    append({ kind: 'PROVENANCE', release_manifest_digest: '2'.repeat(64), supersedes_id: second.id }),
    refused,
  );
  await assert.rejects(append({ kind: 'PROVENANCE', supersedes_id: uuid() }), refused);
});

test('AC3 a row written before the lifecycle keeps NULL provenance and can be corrected', async () => {
  const legacy = await append({
    kind: 'DEPLOYMENT',
    release_manifest_digest: null,
    recorded_by: null,
    recorded_by_kind: null,
    intent_id: null,
    request_digest: null,
  });
  await append({ kind: 'DEPLOYMENT', supersedes_id: legacy.id });
});

test('row security stays on and browser roles cannot read or write', async () => {
  const table = await db.query(`SELECT relrowsecurity FROM pg_class WHERE oid = 'public.release_evidence'::regclass`);
  assert.equal(table.rows[0].relrowsecurity, true);
  const grants = await db.query(`SELECT count(*)::int AS n FROM information_schema.role_table_grants
    WHERE table_name = 'release_evidence' AND grantee IN ('anon', 'authenticated')`);
  assert.equal(grants.rows[0].n, 0);
});
