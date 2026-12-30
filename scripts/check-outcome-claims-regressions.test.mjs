import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { require as tsxRequire } from 'tsx/cjs/api';
import { REPO_ROOT, SCOPE_PATH, copySegments, scanCorpus } from './check-outcome-claims.mjs';
import { verifierProbes, splitClaims, splitWrappers } from './outcome-claims-regression-cases.mjs';

const { findUnsupportedClaims, findUnsupportedOutcomeClaims } = tsxRequire(
  '../apps/marketing/src/lib/public-claims.ts',
  import.meta.url
);
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'bp-outcome-regression-'));
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  return { root, put };
}
const file = (path) => ({ id: 'probe', kind: 'file', path, min_files: 1 });

test('FR-011 vendored parser bytes match their pinned integrity manifest', () => {
  const root = join(REPO_ROOT, 'scripts/vendor/outcome-claims');
  const manifest = JSON.parse(readFileSync(join(root, 'integrity.json'), 'utf8'));
  assert.equal(Object.keys(manifest).length, 2);
  for (const [name, { sha256 }] of Object.entries(manifest))
    assert.equal(
      createHash('sha256')
        .update(readFileSync(join(root, name)))
        .digest('hex'),
      sha256,
      name
    );
});

test('FR-011 parser projections preserve honest data and never execute corpus code', () => {
  for (const [path, text] of [
    ['copy.html', 'Record at<!-- > -->tendance. <span aria-label="Attendance">History</span>'],
    ['copy.md', 'Record **attendance**. <!-- BrightPath raises academic attainment. -->'],
    ['copy.mdx', 'Record attendance. {(() => { throw new Error("must not execute") })()}'],
    ['copy.mdx', 'import "module-that-must-not-be-loaded"\n\nRecord attendance.'],
  ])
    assert.deepEqual(
      copySegments(path, text).flatMap(({ text }) => findUnsupportedOutcomeClaims(text)),
      [],
      path
    );
  assert.ok(
    copySegments(
      'copy.mdx',
      '<span aria-label={"BrightPath raises academic attainment."}>Attendance</span>'
    ).some(({ text }) => findUnsupportedOutcomeClaims(text).length)
  );
});

for (const [name, path, text] of verifierProbes) {
  test(`FR-011 verifier regression: ${name}`, () => {
    const f = fixture();
    f.put(path, text);
    assert.ok(
      scanCorpus(f.root, [file(path)]).findings.some((finding) =>
        finding.includes('outcome: raises academic attainment')
      ),
      `${name}: ${text}`
    );
  });
}

test('FR-011 malformed MDX fails closed', () => {
  for (const text of ['<span>{', "BrightPath {'raises'", '<span title={1 <}>copy</span>']) {
    assert.throws(() => copySegments('copy.mdx', text), /cannot parse copy.mdx/);
  }
});

test('FR-011 all-character split property: four claims, thirty wrapper families', () => {
  assert.equal(splitClaims.length, 4);
  assert.equal(splitWrappers.length, 30);
  const escapes = [];
  let attempted = 0;
  for (const claim of splitClaims) {
    for (const { name, path, wrap } of splitWrappers) {
      for (let split = 0; split <= claim.length; split++) {
        attempted++;
        const input = wrap(claim.slice(0, split), claim.slice(split));
        try {
          if (
            !copySegments(path, input).some(({ text }) => findUnsupportedOutcomeClaims(text).length)
          )
            escapes.push(`${name} split=${split}: ${input}`);
        } catch (error) {
          escapes.push(`${name} split=${split}: ${error.message}`);
        }
      }
    }
  }
  console.log(
    `PROPERTY attempted=${attempted}; escaped=${escapes.length}; seeded-claims=${splitClaims.length}; inline-wrapper-families=${splitWrappers.length}`
  );
  assert.deepEqual(escapes, []);
});

test('FR-011 invisible format characters cannot evade either shared vocabulary', () => {
  for (const invisible of ['\u2063', '\u2061', '\u2062', '\u2064', '\u200e', '\u202a', '\u034f']) {
    const text = `BrightPath ra${invisible}ises academic attainment.`;
    assert.ok(
      findUnsupportedOutcomeClaims(text).some(({ claimClass }) => claimClass === 'outcome'),
      text
    );
    assert.ok(
      findUnsupportedClaims(text).some(({ claimClass }) => claimClass === 'outcome'),
      text
    );
  }
});

test('FR-011 secret paths fail before any file read', () => {
  const f = fixture();
  for (const path of ['.env', 'nested/.env.local'])
    assert.throws(() => scanCorpus(f.root, [file(path)]), /outside copy scope/);
});

test('FR-011 file and ancestor symlinks fail closed', () => {
  const f = fixture();
  f.put('safe/copy.md', 'Attendance records.');
  symlinkSync(join(f.root, 'safe/copy.md'), join(f.root, 'linked.md'));
  symlinkSync(join(f.root, 'safe'), join(f.root, 'linked'));
  for (const path of ['linked.md', 'linked/copy.md'])
    assert.throws(() => scanCorpus(f.root, [file(path)]), /symlink in copy scope/);
});

test('FR-011 tree symlinks fail even when not a copy extension', () => {
  const f = fixture();
  f.put('safe/copy.md', 'Attendance records.');
  f.put('tree/copy.md', 'Attendance records.');
  symlinkSync(join(f.root, 'safe'), join(f.root, 'tree/linked'));
  assert.throws(
    () => scanCorpus(f.root, [{ id: 'tree', kind: 'text-tree', path: 'tree', min_files: 1 }]),
    /symlink in copy scope/
  );
});

test('FR-011 corpus IDs, floors and kind are validated independently', () => {
  const f = fixture();
  f.put('copy.md', 'Attendance records.');
  const valid = file('copy.md');
  assert.throws(() => scanCorpus(f.root, [valid, valid]), /duplicate or missing corpus id/);
  assert.throws(
    () => scanCorpus(f.root, [{ ...valid, id: undefined }]),
    /duplicate or missing corpus id/
  );
  for (const min_files of [0, -1, 0.5, 1.5, '1', undefined])
    assert.throws(() => scanCorpus(f.root, [{ ...valid, min_files }]), /missing corpus floor/);
  assert.throws(() => scanCorpus(f.root, [{ ...valid, kind: 'unknown' }]), /unknown corpus kind/);
});

test('FR-011 graph rejects imported tests and invalid config syntax/options', () => {
  const f = fixture();
  const entry = 'apps/portal/src/main.tsx';
  const config = 'apps/portal/tsconfig.json';
  const corpus = [{ id: 'graph', kind: 'module-graph', path: entry, config, min_files: 1 }];
  f.put(entry, 'import "./page.test";');
  f.put('apps/portal/src/page.test.ts', 'export const label = "Attendance records";');
  f.put(config, '{}');
  assert.throws(() => scanCorpus(f.root, corpus), /test or fixture imported/);
  f.put(entry, 'export const label = "Attendance records";');
  for (const invalid of ['{', '{"compilerOptions":{"target":"invalid"}}']) {
    f.put(config, invalid);
    assert.throws(() => scanCorpus(f.root, corpus), /cannot parse apps\/portal\/tsconfig.json/);
  }
});

test('FR-011 CLI rejects an unknown scope schema', () => {
  const target = join(REPO_ROOT, SCOPE_PATH);
  const original = readFileSync(target, 'utf8');
  try {
    writeFileSync(target, JSON.stringify({ ...JSON.parse(original), schema_version: 2 }));
    const run = cli();
    assert.equal(run.status, 1, run.stdout + run.stderr);
    assert.match(run.stderr, /unknown copy scope schema/);
  } finally {
    writeFileSync(target, original);
  }
});

function cli() {
  return spawnSync(process.execPath, [join(REPO_ROOT, 'scripts/check-outcome-claims.mjs')], {
    encoding: 'utf8',
    timeout: 120000,
  });
}

test('FR-011 verifier entity/separator probes fail the actual declared-corpus CLI', () => {
  const path = 'docs/play-store/RELEASE_NOTES.md';
  const target = join(REPO_ROOT, path);
  const original = readFileSync(target, 'utf8');
  try {
    for (const probe of [
      'BrightPath ra&ZeroWidthSpace;ises academic attainment.',
      'BrightPath ra\u2063ises academic attainment.',
    ]) {
      writeFileSync(target, `${original}\n${probe}\n`);
      const run = cli();
      assert.equal(
        run.status,
        1,
        `scanner exit=${run.status}; ${probe}\n${run.stdout}\n${run.stderr}`
      );
      assert.ok(run.stderr.includes(`${path}:1: outcome: raises academic attainment`), run.stderr);
    }
  } finally {
    writeFileSync(target, original);
  }
});
