// Mutation proof for scripts/check-third-party-source-text.mjs (INV-STRUCT-011).
// Every fixture here is synthetic: it shares only the SHAPE of a copied source
// line, never a line from any studied product.
import assert from 'node:assert/strict';
import { fixtureRestoreProof } from './revert-proof-fixture.mjs';

test('G6.2 source-text disk fixture rejects copied text and restores', (t) => {
  fixtureRestoreProof(t, 'third-party-source-text',
    'see app/models/example.rb:73:  EXAMPLE = "x"',
    'Evidence: `app/models/example.rb:73`.',
    (source) => scanText(source, { thirdParty: true }));
});
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  MIN_FILES,
  SELFTEST,
  isThirdPartyStudy,
  runScan,
  scanDocument,
  scanText,
  selftest,
} from './check-third-party-source-text.mjs';

const SCRIPT = fileURLToPath(new URL('./check-third-party-source-text.mjs', import.meta.url));

function run(args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
}

test('selftest fixtures all agree with the detector', () => {
  assert.deepEqual(selftest(), []);
  assert.ok(SELFTEST.length >= 20, 'fixture corpus must stay substantive');
});

test('a grep-output line for a Ruby path is flagged in any document', () => {
  const findings = scanText('see app/models/example.rb:73:  EXAMPLE = "x"', { thirdParty: false });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, 'grep-output-foreign-path');
});

test('a bare path:line citation is the permitted evidence form', () => {
  assert.deepEqual(scanText('Evidence: `app/models/example.rb:73`.', { thirdParty: true }), []);
  assert.deepEqual(scanText('(`conversation.rb:160-166`)', { thirdParty: true }), []);
});

test('Ruby and Kotlin statement shapes are flagged only in third-party study documents', () => {
  const ruby = 'def self.max_size';
  const kotlin = '    override fun onCreate(savedInstanceState: Bundle?) {';
  assert.equal(scanText(ruby, { thirdParty: true }).length, 1);
  assert.equal(scanText(kotlin, { thirdParty: true }).length, 1);
  assert.equal(scanText(ruby, { thirdParty: false }).length, 0);
  assert.equal(scanText(kotlin, { thirdParty: false }).length, 0);
});

test('a copied grep line cannot hide behind its line-number prefix', () => {
  const findings = scanText('"71:  RETIRE_LIMIT = 1"', { thirdParty: true });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, 'ruby-style-constant');
});

test("BrightPath's own quoted TypeScript is not flagged", () => {
  const own = [
    'backend/src/x.ts:24:export const ACTIVE_STATUSES = [\'active\'] as const;',
    '  TERMS_OF_SERVICE = \'terms_of_service\',',
    '94:            client_message_id: dto.clientMessageId || null,',
    '    publish_at: new Date(),',
  ].join('\n');
  assert.deepEqual(scanText(own, { thirdParty: true }), []);
});

test('a document is a third-party study when it names a studied checkout or vendor', () => {
  assert.equal(isThirdPartyStudy('relative to ../BrightPath-runtime/ext/canvas-android'), true);
  assert.equal(isThirdPartyStudy('Canvas LMS is AGPL-3.0, so I used Instructure docs'), true);
  assert.equal(isThirdPartyStudy('# BrightPath grading spec'), false);
});

test('the detector exempts only its own two source files', () => {
  const text = 'def self.max_size\n```ruby\n';
  assert.deepEqual(scanDocument('scripts/check-third-party-source-text.mjs', text), []);
  assert.ok(scanDocument('docs/product/canvas-parity/X.md', `canvas-lms\n${text}`).length >= 2);
});

test('a shrunken corpus fails rather than passing vacuously', () => {
  const result = runScan([], { floor: MIN_FILES });
  assert.equal(result.ok, false);
  assert.match(result.floorProblem, /floor/);
});

test('CLI: an offending study document fails and a clean one passes (explicit files)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-source-text-'));
  try {
    const bad = join(dir, 'bad.md');
    const good = join(dir, 'good.md');
    writeFileSync(
      bad,
      'Study of canvas-lms.\n\n```json\n{"evidence_log_line": "app/models/example.rb:12:  EXAMPLE_TITLE = \\"Example\\""}\n```\n',
    );
    writeFileSync(good, 'Study of canvas-lms.\n\nEvidence: `app/models/example.rb:12`.\n');
    const failing = run(['--files', bad]);
    assert.equal(failing.status, 1);
    assert.match(failing.stderr, /INV-STRUCT-011/);
    assert.match(failing.stderr, /grep-output-foreign-path/);
    const passing = run(['--files', good]);
    assert.equal(passing.status, 0, passing.stderr);
    assert.match(passing.stdout, /PASS/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Canvas product names classify a study as third-party without an Instructure mention', () => {
  for (const name of ['Study of Canvas LMS', 'see canvas-lms', 'the canvas-ios client', 'canvas_android notes', 'Canvas iOS app']) {
    assert.equal(isThirdPartyStudy(name), true, name);
  }
});

test('plain English "canvas" and longer words containing it are not third-party markers', () => {
  for (const text of ['HTML canvas element', 'canvas.getContext("2d")', 'docs/product/canvas-parity/x.md', 'canvasing lms']) {
    assert.equal(isThirdPartyStudy(text), false, text);
  }
});

test('the Canvas LMS study reproduction yields Ruby findings; without the marker it yields none', () => {
  const study = '# Study of Canvas LMS\n\n```text\ndef reserve_for(participant)\n  EXAMPLE_LIMIT = 1\nend\n```\n';
  const rules = scanDocument('docs/product/study.md', study).map((f) => f.rule);
  assert.ok(rules.includes('ruby-definition'), rules.join(','));
  assert.ok(rules.includes('ruby-style-constant'), rules.join(','));
  const unmarked = study.replace('Canvas LMS', 'Example LMS');
  assert.deepEqual(scanDocument('docs/product/study.md', unmarked), []);
});

test('CLI: the selftest passes and the whole tracked tree is clean', () => {
  const self = run(['--selftest']);
  assert.equal(self.status, 0, self.stderr);
  const tree = run([]);
  assert.equal(tree.status, 0, `${tree.stdout}\n${tree.stderr}`);
  const scanned = Number(tree.stdout.match(/in (\d+) tracked Markdown files/)?.[1] ?? 0);
  assert.ok(scanned >= MIN_FILES, `scanned ${scanned}, floor ${MIN_FILES}`);
});
