#!/usr/bin/env node
/** Local-only, real-engine revert proof. Production rules/source are never edited. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseTapCounts } from './lib/node-test-count.mjs';

const root = process.cwd();
const original = readFileSync('.claude/semgrep/brightpath-invariants.yml', 'utf8');
const candidate = readFileSync('scripts/p35-browser-storage-measurement.yml', 'utf8');
const addition = candidate.slice(candidate.indexOf('  - id: p35-browser-storage-sink-measurement'));
assert.ok(addition.startsWith('  - id: '));
const marker = '  # SEC-039 / INV-SEC-070 / ADR-012 4.7.';
assert.ok(original.includes(marker), 'The sink rule must be enabled in the canonical config');
const withoutSink = original.slice(0, original.indexOf(marker));
const temp = mkdtempSync(path.join(tmpdir(), 'p35-browser-store-mutation-'));
const copy = path.join(temp, 'rules.yml');
const run = (name, pattern, env = {}) => {
  const r = spawnSync(
    process.execPath,
    [
      '--test',
      '--test-reporter=tap',
      `--test-name-pattern=${pattern}`,
      'scripts/session-custody-store-scan.test.mjs',
    ],
    {
      cwd: root,
      encoding: 'utf8',
      timeout: 180_000,
      maxBuffer: 10 * 1024 * 1024,
      env: { ...process.env, ...env },
    }
  );
  assert.ifError(r.error);
  const failures = parseTapCounts(r.stdout).fail;
  assert.ok(Number.isInteger(failures), r.stdout + r.stderr);
  console.log(`${name} exit=${r.status} failures=${failures}`);
  return { exit: r.status, failures, transcript: r.stdout + r.stderr };
};
try {
  writeFileSync(copy, original);
  const green = run('P35_SINK_COPY_GREEN', 'P35 sink ownership', {
    P35_BROWSER_STORE_CONFIG: copy,
  });
  assert.equal(green.exit, 0, green.transcript);
  // Remove ONLY the newly enabled sink rule. Every older rule remains.
  writeFileSync(copy, withoutSink);
  assert.equal(readFileSync(copy, 'utf8'), withoutSink);
  const digest = createHash('sha256').update(withoutSink).digest('hex');
  console.log(`P35_SINK_MUTANT older_rules_retained=true sha256=${digest}`);
  const mutation = run('P35_SINK_MUTATION', 'P35 sink ownership', {
    P35_BROWSER_STORE_CONFIG: copy,
  });
  assert.equal(mutation.exit, 1, mutation.transcript);
  assert.equal(mutation.failures, 67, mutation.transcript);
  assert.ok(!mutation.transcript.includes('a partial scan is not ownership evidence'));
  const typeMutation = run('P35_TYPES_MUTATION', 'P35 owner API', { P35_OWNER_MUTATION: '1' });
  assert.equal(typeMutation.exit, 1, typeMutation.transcript);
  assert.equal(typeMutation.failures, 1, typeMutation.transcript);
  writeFileSync(copy, original);
  const restored = run('P35_RESTORED_GREEN', 'P35 ', { P35_BROWSER_STORE_CONFIG: copy });
  assert.equal(restored.exit, 0, restored.transcript);
  console.log('P35_MUTATION_PROOF exit=0 production_rules_and_source_untouched=true');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
