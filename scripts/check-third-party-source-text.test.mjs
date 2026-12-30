// Mutation proof for scripts/check-third-party-source-text.mjs (INV-STRUCT-011).
// Every fixture here is synthetic: it shares only the SHAPE of a copied source
// line, never a line from any studied product.
import assert from 'node:assert/strict';
import { fixtureRestoreProof } from './revert-proof-fixture.mjs';

test('G6.2 source-text disk fixture rejects copied text and restores', (t) => {
  fixtureRestoreProof(
    t,
    'third-party-source-text',
    'see app/models/example.rb:73:  EXAMPLE = "x"',
    'Evidence: `app/models/example.rb:73`.',
    (source) => scanText(source, { thirdParty: true })
  );
});
import { mkdtempSync, writeFileSync, rmSync, readFileSync, mkdirSync } from 'node:fs';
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
  hashToken,
  scanNames,
  scanReferenceFile,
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
    "backend/src/x.ts:24:export const ACTIVE_STATUSES = ['active'] as const;",
    "  TERMS_OF_SERVICE = 'terms_of_service',",
    '94:            client_message_id: dto.clientMessageId || null,',
    '    publish_at: new Date(),',
  ].join('\n');
  assert.deepEqual(scanText(own, { thirdParty: true }), []);
});

test('a document is a third-party study when it names a studied checkout or vendor', () => {
  assert.equal(isThirdPartyStudy('# Third-party study of FableLearn Mobile'), true);
  assert.equal(isThirdPartyStudy('# Study of FableLearn LMS'), true);
  assert.equal(isThirdPartyStudy('# BrightPath grading spec'), false);
});

test('the detector exempts only its own two source files', () => {
  const text = 'def self.max_size\n```ruby\n';
  assert.deepEqual(scanDocument('scripts/check-third-party-source-text.mjs', text), []);
  assert.ok(
    scanDocument('docs/product/study.md', `# Study of FableLearn LMS\n${text}`).length >= 2
  );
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
      '# Study of FableLearn LMS\n\n```json\n{"evidence_log_line": "app/models/example.rb:12:  EXAMPLE_TITLE = \\"Example\\""}\n```\n'
    );
    writeFileSync(good, '# BrightPath requirement\n\nEvidence: `app/models/example.rb:12`.\n');
    const failing = run(['--files', bad]);
    assert.equal(failing.status, 1);
    assert.match(failing.stderr, /INV-STRUCT-011/);
    assert.match(failing.stderr, /grep-output-foreign-path/);
    const passing = run(['--files', good]);
    assert.equal(passing.status, 0, passing.stderr);
    assert.match(passing.stdout, /PASS/);
    const audit = run(['--audit-names', '--files', good]);
    assert.equal(audit.status, 0, audit.stderr);
    assert.match(audit.stdout, /REFERENCE AUDIT:.*0 product references/);
    assert.equal(run(['--audit-names', '--files', bad]).status, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('fictional product studies classify without a vendor mention', () => {
  for (const name of [
    '# Study of FableLearn LMS',
    '# Third-party study: FableLearn',
    '# External reference study: FableLearn Mobile',
    '# Study of FableLearn Android',
    '# Study of FableLearn iOS app',
  ]) {
    assert.equal(isThirdPartyStudy(name), true, name);
  }
});

test('drawing surfaces and unrelated longer words are not third-party markers', () => {
  for (const text of [
    'HTML canvas element',
    'canvas.getContext("2d")',
    'Draw on an HTML canvas',
    'canvasing lms',
  ]) {
    assert.equal(isThirdPartyStudy(text), false, text);
  }
});

test('the fictional study reproduction yields Ruby findings; without the marker it yields none', () => {
  const study =
    '# Study of FableLearn LMS\n\n```text\ndef reserve_for(participant)\n  EXAMPLE_LIMIT = 1\nend\n```\n';
  const rules = scanDocument('docs/product/study.md', study).map((f) => f.rule);
  assert.ok(rules.includes('ruby-definition'), rules.join(','));
  assert.ok(rules.includes('ruby-style-constant'), rules.join(','));
  const unmarked = study.replace('Study of FableLearn LMS', 'BrightPath requirements');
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

const FICTIONAL_HASHES = [hashToken('FableLearn'), hashToken('FableWorks')];

test('hash recogniser rejects whole product/vendor tokens case-insensitively', () => {
  for (const text of [
    'Use FableLearn LMS.',
    'fAbLeWoRkS docs',
    'fablelearn-mobile',
    'fablelearn_ios',
  ]) {
    assert.equal(scanNames('docs/spec.md', text, FICTIONAL_HASHES).length, 1, text);
    assert.equal(isThirdPartyStudy(text, FICTIONAL_HASHES), true, text);
  }
  assert.deepEqual(scanNames('docs/spec.md', 'prefablelearn fablelearning', FICTIONAL_HASHES), []);
});

test('drawing and dependency senses stay allowed without exempting other text', () => {
  for (const text of [
    'HTML canvas element',
    'canvas.getContext("2d")',
    "const canvas = document.createElement('canvas');",
  ]) {
    assert.deepEqual(scanReferenceFile('docs/spec.md', text), [], text);
  }
  assert.deepEqual(
    scanReferenceFile('pnpm-lock.yaml', '      ' + 'HTML canvas'.split(' ')[1] + ': ^3.0.0'),
    []
  );
  assert.equal(
    scanNames('docs/spec.md', 'HTML canvas; use FableLearn as a reference.', FICTIONAL_HASHES)
      .length,
    1
  );
  assert.equal(
    scanNames('pnpm-lock.yaml', '# Use FableLearn as reference', FICTIONAL_HASHES).length,
    1
  );
});

test('CLI rejects a source-free synthetic study, not just copied statements', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-study-'));
  try {
    const path = join(dir, 'study.md');
    writeFileSync(path, '# Study of FableLearn LMS\nBehaviour described independently.\n');
    const result = run(['--files', path]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /external-study-document/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI checks tracked specs, non-Markdown text, dot-folders and names in paths', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-names-'));
  try {
    const fixtureScript = join(dir, 'guard.mjs');
    const source = readFileSync(SCRIPT, 'utf8').replace(
      /Object\.freeze\(\[[\s\S]*?\]\)/,
      `Object.freeze(${JSON.stringify(FICTIONAL_HASHES)})`
    );
    writeFileSync(fixtureScript, source);
    const git = (...args) => {
      const result = spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr);
    };
    git('init', '--quiet');
    const check = () =>
      spawnSync(process.execPath, [fixtureScript], { cwd: dir, encoding: 'utf8' });
    mkdirSync(join(dir, 'features'));
    mkdirSync(join(dir, '.workers'));
    for (let i = 0; i < MIN_FILES; i += 1)
      writeFileSync(join(dir, 'features', `${i}.md`), '# BrightPath requirement\n');
    git('add', '--', 'features', '.workers');
    assert.equal(check().status, 0);
    const spec = join(dir, 'features', '0.md');
    writeFileSync(spec, '# BrightPath requirement\nUse FableLearn as a reference.\n');
    const mutation = check();
    assert.equal(mutation.status, 1, mutation.stdout);
    assert.match(mutation.stderr, /features\/0\.md:2 \[reference-product-name\]/);
    writeFileSync(spec, '# BrightPath requirement\n');
    assert.equal(check().status, 0);
    writeFileSync(spec, '# BrightPath requirement\nHTML FableLearn LMS is the reference.\n');
    assert.equal(check().status, 1, 'a drawing prefix must not hide a product reference');
    writeFileSync(spec, '# BrightPath requirement\n');
    writeFileSync(join(dir, '.workers', 'prompt.txt'), 'Follow FableWorks.\n');
    git('add', '--', 'features', '.workers');
    assert.equal(check().status, 1);
    writeFileSync(join(dir, '.workers', 'prompt.txt'), 'Follow BrightPath requirements.\n');
    const named = join(dir, 'features', 'fablelearn-notes.txt');
    writeFileSync(named, 'Neutral contents.\n');
    git('add', '--', 'features', '.workers');
    const pathMutation = check();
    assert.equal(pathMutation.status, 1);
    assert.match(pathMutation.stderr, /reference-product-path/);
    git('rm', '-f', '--', 'features/fablelearn-notes.txt');
    assert.equal(check().status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
