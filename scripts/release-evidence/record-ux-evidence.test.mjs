// Feature 40 US-40.4 FR-005 FR-014: release-evidence writer tool.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EvidenceRefusal,
  appendEvidence,
  main,
  parseArgs,
  validateEvidence,
} from './record-ux-evidence.mjs';

const DIGEST = 'b'.repeat(64);
const base = { journey_id: 'journey-x', kind: 'DEPLOYED_SYNTHETIC', artifact_digest: DIGEST, result: 'PASS' };

test('US-40.4 FR-005 FR-014 accepts a valid record and normalises it', () => {
  const r = validateEvidence({ ...base, locale: 'en', device: 'Model A 3GB' });
  assert.deepEqual(r, { ...base, device: 'Model A 3GB', locale: 'en' });
});

test('US-40.4 refuses unknown kinds', () => {
  assert.throws(() => validateEvidence({ ...base, kind: 'GUT_FEELING' }), EvidenceRefusal);
});

test('US-40.4 FR-014 refuses screenshot and mockup artifacts without a digest', () => {
  for (const kind of ['SCREENSHOT', 'MOCKUP']) {
    assert.throws(() => validateEvidence({ ...base, kind, artifact_digest: '' }), /digest is required/);
  }
  assert.throws(() => validateEvidence({ ...base, artifact_digest: 'xyz' }), EvidenceRefusal);
});

test('US-40.4 refuses bad result, journey, locale and personal-data-shaped fields', () => {
  assert.throws(() => validateEvidence({ ...base, result: 'MAYBE' }), EvidenceRefusal);
  assert.throws(() => validateEvidence({ ...base, journey_id: 'bad id' }), EvidenceRefusal);
  assert.throws(() => validateEvidence({ ...base, locale: 'english!' }), EvidenceRefusal);
  assert.throws(() => validateEvidence({ ...base, device: 'teacher@school.example' }), EvidenceRefusal);
  assert.throws(() => validateEvidence({ ...base, device: '+254 700 000 000' }), EvidenceRefusal);
});

test('US-40.4 appends exactly one row under the writer role in a transaction', async () => {
  const queries = [];
  const client = {
    connect: async () => {},
    end: async () => {},
    query: async (sql, params) => {
      queries.push([sql.replace(/\s+/g, ' ').trim(), params]);
      return { rowCount: 1 };
    },
  };
  await appendEvidence(validateEvidence(base), 'postgres://example', async () => client);
  assert.equal(queries[0][0], 'BEGIN');
  assert.equal(queries[1][0], 'SET LOCAL ROLE bp_release_evidence_writer');
  assert.match(queries[2][0], /^INSERT INTO public\.ux_evidence_records/);
  assert.deepEqual(queries[2][1], ['journey-x', 'DEPLOYED_SYNTHETIC', DIGEST, null, null, 'PASS']);
  assert.equal(queries[3][0], 'COMMIT');
});

test('US-40.4 requires a runtime connection string and never reads .env', async () => {
  await assert.rejects(() => appendEvidence(validateEvidence(base), undefined), EvidenceRefusal);
  const lines = [];
  const log = { log: (l) => lines.push(l), error: (l) => lines.push(l) };
  const argv = ['--journey-id', 'journey-x', '--kind', 'MOCKUP', '--artifact-digest', DIGEST, '--result', 'PASS'];
  assert.equal(await main(argv, {}, log), 2);
  assert.equal(await main([...argv, '--dry-run'], {}, log), 0);
});

test('US-40.4 parseArgs rejects stray and valueless flags', () => {
  assert.throws(() => parseArgs(['stray']), EvidenceRefusal);
  assert.throws(() => parseArgs(['--kind']), EvidenceRefusal);
});
