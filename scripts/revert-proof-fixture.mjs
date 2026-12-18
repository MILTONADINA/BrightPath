// INV-VERIFY-001: exercise the authoritative checker on disk-backed inputs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTapCounts, singleTapCounts } from './lib/node-test-count.mjs';

export function fixtureRestoreProof(t, label, violating, clean, check) {
  const root = mkdtempSync(join(tmpdir(), 'brightpath-revert-proof-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const input = join(root, 'input.json');
  const run = (value) => {
    writeFileSync(input, JSON.stringify(value));
    return check(JSON.parse(readFileSync(input, 'utf8')));
  };
  assert.deepEqual(run(clean), [], `${label}: initial clean fixture`);
  const failures = run(violating);
  assert.ok(
    Array.isArray(failures) && failures.length > 0,
    `${label}: planted violation must fail the authoritative checker`
  );
  assert.deepEqual(run(clean), [], `${label}: restored fixture`);
  t.diagnostic(`G6.2 ${label}: clean PASS; planted violation FAIL; restore PASS`);
}

// Expose the real removal test through the inventory's supported CLI protocol.
export function runGuardRemovalSelftest(testFile, testName) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const pattern = `^${testName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`;
  const result = spawnSync(
    process.execPath,
    [
      '--test',
      '--test-reporter=tap',
      '--test-concurrency=1',
      '--test-name-pattern',
      pattern,
      fileURLToPath(testFile),
    ],
    { env, encoding: 'utf8', timeout: 60_000, maxBuffer: 2 * 1024 * 1024 }
  );
  process.stdout.write(result.stdout ?? '');
  process.stderr.write(result.stderr ?? '');
  const output = result.stdout ?? '';
  const hasRemovalProof =
    output.includes(`ok 1 - ${testName}\n`) &&
    [
      ['original', 0],
      ['guard-removed', 1],
      ['restored', 0],
    ].every(([phase, status]) =>
      new RegExp(
        `^# G6.2 [^\\n]+ phase=${phase} exit=${status} detector_sha256=[a-f0-9]{64} test_sha256=[a-f0-9]{64}$`,
        'm'
      ).test(output)
    );
  if (
    result.error ||
    result.signal ||
    result.status !== 0 ||
    !hasRemovalProof ||
    !Object.entries({ tests: 1, pass: 1, fail: 0, cancelled: 0, skipped: 0, todo: 0 }).every(
      ([key, expected]) => singleTapCounts(output)[key] === expected
    )
  ) {
    console.error(
      `FAIL: enforcement-removal selftest: ${result.error?.message ?? `exit=${result.status}`}`
    );
    return 1;
  }
  return 0;
}

// Unlike fixtureRestoreProof, this removes enforcement from a COPY of the
// authoritative detector and reruns an existing test file without changing any
// assertion or input. Each phase uses a fresh process to avoid ESM cache reuse.
export function guardRemovalProof(
  t,
  { testFile, checker, testName, needle, replacement, dependencies = [] }
) {
  testFile = new URL(testFile);
  const sourceUrl = new URL(checker, testFile);
  const source = readFileSync(sourceUrl, 'utf8');
  const sha256 = (value) => createHash('sha256').update(value).digest('hex');
  assert.notEqual(needle, replacement, 'guard-removal mutation must change the source');
  assert.equal(source.split(needle).length, 2, 'guard-removal target must occur exactly once');

  const root = mkdtempSync(join(tmpdir(), 'brightpath-checker-removal-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const detector = join(root, checker);
  const fixtureTest = join(root, basename(fileURLToPath(testFile)));
  copyFileSync(sourceUrl, detector);
  copyFileSync(testFile, fixtureTest);
  assert.equal(sha256(readFileSync(detector)), sha256(source), 'initial detector copy is exact');
  assert.equal(
    sha256(readFileSync(fixtureTest)),
    sha256(readFileSync(testFile)),
    'test copy is exact'
  );

  // Dependency links resolve to their real repository paths, retaining their
  // normal package resolution without copying the repository or its secrets.
  for (const dependency of ['revert-proof-fixture.mjs', ...dependencies]) {
    const url = new URL(dependency, testFile);
    symlinkSync(fileURLToPath(url), join(root, dependency));
    t.diagnostic(`G6.2 dependency ${dependency} sha256=${sha256(readFileSync(url))}`);
  }

  const pattern = `^${testName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`;
  // A nested CLI run is an independent test coordinator, not another worker of
  // this coordinator. Inheriting Node's private marker silently runs no files.
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const run = (phase) => {
    const args = [
      '--test',
      '--test-reporter=tap',
      '--test-concurrency=1',
      '--test-name-pattern',
      pattern,
      fixtureTest,
    ];
    const result = spawnSync(process.execPath, args, {
      cwd: root,
      env,
      encoding: 'utf8',
      timeout: 60_000,
      maxBuffer: 1024 * 1024,
    });
    const output = result.stdout + result.stderr;
    t.diagnostic(
      `G6.2 ${checker} phase=${phase} exit=${result.status} detector_sha256=${sha256(readFileSync(detector))} test_sha256=${sha256(readFileSync(fixtureTest))}`
    );
    t.diagnostic(
      `command: ${process.execPath} ${args.map((arg) => JSON.stringify(arg)).join(' ')}`
    );
    for (const line of output.trimEnd().split('\n')) t.diagnostic(line);
    assert.ifError(result.error);
    assert.equal(result.signal, null, `${phase}: child must not be signalled`);
    const counts = parseTapCounts(output);
    assert.equal(counts.tests, 1, `${phase}: exactly one existing test must execute`);
    for (const counter of ['cancelled', 'skipped', 'todo']) assert.equal(counts[counter], 0, `${phase}: no ${counter} tests`);
    return { ...result, output, counts };
  };
  const requirePass = (phase) => {
    const result = run(phase);
    assert.equal(result.status, 0, `${phase}: existing detector-facing assertion must pass`);
    assert.deepEqual([result.counts.pass, result.counts.fail], [1, 0]);
  };

  requirePass('original');
  try {
    writeFileSync(detector, source.replace(needle, replacement));
    const removed = run('guard-removed');
    assert.equal(removed.status, 1, 'guard removal must fail the existing assertion');
    assert.deepEqual([removed.counts.pass, removed.counts.fail], [0, 1]);
    assert.match(removed.output, /code: 'ERR_ASSERTION'/, 'a crash is not a mutation proof');
    assert.match(
      removed.output,
      /operator: 'deepStrictEqual'/,
      'the detector verdict assertion must fail'
    );
    assert.ok(removed.output.includes(`not ok 1 - ${testName}`), 'the selected test must fail');
  } finally {
    writeFileSync(detector, source);
    assert.equal(sha256(readFileSync(detector)), sha256(source), 'restored detector copy is exact');
    requirePass('restored');
  }
  assert.equal(
    sha256(readFileSync(sourceUrl)),
    sha256(source),
    'repository detector stays unchanged'
  );
  assert.equal(
    sha256(readFileSync(fixtureTest)),
    sha256(readFileSync(testFile)),
    'assertions stay unchanged'
  );
}
