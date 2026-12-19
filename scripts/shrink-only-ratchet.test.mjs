import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  atomicReplace,
  compareCounterDebt,
  compareIdentityDebt,
  compareRatioFloor,
  compareScalarDebt,
  updateShrinkOnlyRatchet,
  updateShrinkOnlyRatchetBundle,
} from './shrink-only-ratchet.mjs';
import { evaluate, populationDigest, verifyPopulationSource } from './check-migration-review.mjs';

const HELPER_URL = new URL('./shrink-only-ratchet.mjs', import.meta.url).href;

function fixture(contents = '4\n') {
  const root = mkdtempSync(join(tmpdir(), 'brightpath-ratchet-'));
  const path = join(root, 'baseline');
  writeFileSync(path, contents);
  return { root, path };
}

function scalar(path, current) {
  return updateShrinkOnlyRatchet({
    baselinePath: path,
    current,
    parseBaseline: (text) => {
      if (!/^\d+\n$/.test(text)) throw new Error('not one numeric record');
      return Number(text.trim());
    },
    compare: compareScalarDebt,
    serialize: (value) => `${value}\n`,
    label: 'fixture scalar',
  });
}

test('missing and malformed reviewed baselines cannot be seeded by maintenance mode', () => {
  const { root, path } = fixture('not-a-number\n');
  try {
    assert.throws(() => scalar(path, 0), /malformed/);
    rmSync(path);
    assert.throws(() => scalar(path, 0), /existing reviewed baseline/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('growth is rejected and preserves the reviewed bytes', () => {
  const { root, path } = fixture();
  try {
    const before = readFileSync(path, 'utf8');
    assert.throws(() => scalar(path, 5), /refusing baseline growth/);
    assert.equal(readFileSync(path, 'utf8'), before);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('an identity swap is a regression even when total debt falls', () => {
  const comparison = compareIdentityDebt(['kept', 'removed'], ['kept', 'legacy', 'removed']);
  assert.deepEqual(comparison.regressions, []);
  assert.equal(comparison.improvements.length, 1);
  const swapped = compareIdentityDebt(['kept', 'novel'], ['kept', 'legacy', 'removed']);
  assert.match(swapped.regressions.join('\n'), /novel grew 0 -> 1/);
});

test('one improved counter cannot pay for another counter growing', () => {
  const comparison = compareCounterDebt(
    { parser: 0, product: 2 },
    { parser: 1, product: 1 },
    ['parser', 'product'],
  );
  assert.equal(comparison.improvements.length, 1);
  assert.equal(comparison.regressions.length, 1);
});

test('strict shrink replaces the baseline and reports the transition', () => {
  const { root, path } = fixture();
  try {
    assert.deepEqual(scalar(path, 3).changed, true);
    assert.equal(readFileSync(path, 'utf8'), '3\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('equality is byte-for-byte no-write, including a read-only baseline', () => {
  const { root, path } = fixture();
  try {
    chmodSync(path, 0o444);
    assert.deepEqual(scalar(path, 4).changed, false);
    assert.equal(readFileSync(path, 'utf8'), '4\n');
  } finally {
    chmodSync(path, 0o644);
    rmSync(root, { recursive: true, force: true });
  }
});

test('a serializer cannot encode wider or malformed debt after an approved shrink', () => {
  for (const serialized of ['999\n', 'not-a-number\n']) {
    const { root, path } = fixture();
    try {
      const before = readFileSync(path, 'utf8');
      assert.throws(
        () =>
          updateShrinkOnlyRatchet({
            baselinePath: path,
            current: 3,
            parseBaseline: (text) => {
              if (!/^\d+\n$/.test(text)) throw new Error('not one numeric record');
              return Number(text.trim());
            },
            compare: compareScalarDebt,
            serialize: () => serialized,
            label: 'hostile serializer',
          }),
        /serializer produced a malformed baseline|did not round-trip/,
      );
      assert.equal(readFileSync(path, 'utf8'), before);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test('a malformed second member prevents every paired-baseline write', () => {
  const first = fixture('4\n');
  const second = fixture('malformed\n');
  try {
    assert.throws(
      () =>
        updateShrinkOnlyRatchetBundle({
          entries: [
            {
              baselinePath: first.path,
              current: 3,
              parseBaseline: (text) => {
                if (!/^\d+\n$/.test(text)) throw new Error('not numeric');
                return Number(text.trim());
              },
              compare: compareScalarDebt,
              serialize: (value) => `${value}\n`,
              label: 'first pair member',
            },
            {
              baselinePath: second.path,
              current: 3,
              parseBaseline: (text) => {
                if (!/^\d+\n$/.test(text)) throw new Error('not numeric');
                return Number(text.trim());
              },
              compare: compareScalarDebt,
              serialize: (value) => `${value}\n`,
              label: 'second pair member',
            },
          ],
        }),
      /second pair member.*malformed/,
    );
    assert.equal(readFileSync(first.path, 'utf8'), '4\n');
    assert.equal(readFileSync(second.path, 'utf8'), 'malformed\n');
  } finally {
    rmSync(first.root, { recursive: true, force: true });
    rmSync(second.root, { recursive: true, force: true });
  }
});

test('a bundle may tighten one member while preserving an equal member byte-for-byte', () => {
  const first = fixture('4\n');
  const second = fixture('4\n');
  try {
    const transition = updateShrinkOnlyRatchetBundle({
      entries: [
        { baselinePath: first.path, current: 3 },
        { baselinePath: second.path, current: 4 },
      ].map(({ baselinePath, current }) => ({
        baselinePath,
        current,
        parseBaseline: (text) => Number(text.trim()),
        compare: compareScalarDebt,
        serialize: (value) => `${value}\n`,
      })),
    });
    assert.equal(transition.changed, true);
    assert.deepEqual(transition.transitions.map((item) => item.changed), [true, false]);
    assert.equal(readFileSync(first.path, 'utf8'), '3\n');
    assert.equal(readFileSync(second.path, 'utf8'), '4\n');
  } finally {
    rmSync(first.root, { recursive: true, force: true });
    rmSync(second.root, { recursive: true, force: true });
  }
});

test('a failed second paired replacement restores the first baseline bytes', () => {
  const first = fixture('4\n');
  const second = fixture('4\n');
  const priorFailureSeam = process.env.BRIGHTPATH_TEST_RATCHET_FAIL_AFTER_FIRST;
  try {
    process.env.BRIGHTPATH_TEST_RATCHET_FAIL_AFTER_FIRST = '1';
    assert.throws(
      () =>
        updateShrinkOnlyRatchetBundle({
          entries: [first.path, second.path].map((baselinePath) => ({
            baselinePath,
            current: 3,
            parseBaseline: (text) => Number(text.trim()),
            compare: compareScalarDebt,
            serialize: (value) => `${value}\n`,
          })),
        }),
      /paired replacement failed.*originals restored/,
    );
    assert.equal(readFileSync(first.path, 'utf8'), '4\n');
    assert.equal(readFileSync(second.path, 'utf8'), '4\n');
  } finally {
    if (priorFailureSeam === undefined) {
      delete process.env.BRIGHTPATH_TEST_RATCHET_FAIL_AFTER_FIRST;
    } else {
      process.env.BRIGHTPATH_TEST_RATCHET_FAIL_AFTER_FIRST = priorFailureSeam;
    }
    rmSync(first.root, { recursive: true, force: true });
    rmSync(second.root, { recursive: true, force: true });
  }
});

function maintenanceProgram({ bundle, current }) {
  const operation = bundle
    ? `updateShrinkOnlyRatchetBundle({entries:[process.env.B1,process.env.B2].map(baselinePath=>({baselinePath,current:${current},parseBaseline:t=>Number(t.trim()),compare:compareScalarDebt,serialize:v=>v+'\\n'}))});`
    : `updateShrinkOnlyRatchet({baselinePath:process.env.B1,current:${current},parseBaseline:t=>Number(t.trim()),compare:compareScalarDebt,serialize:v=>v+'\\n'});`;
  return `import {compareScalarDebt,updateShrinkOnlyRatchet,updateShrinkOnlyRatchetBundle} from ${JSON.stringify(HELPER_URL)};${operation}`;
}

async function staleProcessRace({ bundle }) {
  const root = mkdtempSync(join(tmpdir(), 'brightpath-ratchet-process-race-'));
  const first = join(root, 'first');
  const second = join(root, 'second');
  writeFileSync(first, '10\n');
  if (bundle) writeFileSync(second, '10\n');
  const env = { ...process.env, B1: first, B2: second };
  const stale = spawn(
    process.execPath,
    ['--input-type=module', '-e', maintenanceProgram({ bundle, current: 8 })],
    {
      env: { ...env, BRIGHTPATH_TEST_RATCHET_PAUSE_AFTER_PREPARE: '1' },
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  );
  let stdout = '';
  let stderr = '';
  let concurrentStatus = null;
  stale.stdout.on('data', (chunk) => {
    stdout += chunk;
    if (concurrentStatus !== null || !stdout.includes('RATCHET_PREPARED')) return;
    const concurrent = spawnSync(
      process.execPath,
      ['--input-type=module', '-e', maintenanceProgram({ bundle, current: 7 })],
      { env, encoding: 'utf8' },
    );
    concurrentStatus = concurrent.status;
    if (concurrent.status !== 0) stderr += concurrent.stderr;
    stale.stdin.end();
  });
  stale.stderr.on('data', (chunk) => { stderr += chunk; });
  const staleStatus = await new Promise((resolve, reject) => {
    stale.once('error', reject);
    stale.once('close', resolve);
  });
  return {
    root,
    first,
    second,
    staleStatus,
    concurrentStatus,
    stderr,
  };
}

test('a stale scalar process cannot widen a stricter concurrent publication', { timeout: 5_000 }, async () => {
  const result = await staleProcessRace({ bundle: false });
  try {
    assert.equal(result.concurrentStatus, 0, result.stderr);
    assert.notEqual(result.staleStatus, 0);
    assert.match(result.stderr, /changed after preparation.*stale maintenance publication/);
    assert.equal(readFileSync(result.first, 'utf8'), '7\n');
    assert.equal(readdirSync(result.root).some((name) => name.endsWith('.ratchet-lock')), false);
  } finally {
    rmSync(result.root, { recursive: true, force: true });
  }
});

test('a stale bundle process cannot widen a stricter concurrent pair', { timeout: 5_000 }, async () => {
  const result = await staleProcessRace({ bundle: true });
  try {
    assert.equal(result.concurrentStatus, 0, result.stderr);
    assert.notEqual(result.staleStatus, 0);
    assert.match(result.stderr, /changed after preparation.*stale maintenance publication/);
    assert.equal(readFileSync(result.first, 'utf8'), '7\n');
    assert.equal(readFileSync(result.second, 'utf8'), '7\n');
    assert.equal(readdirSync(result.root).some((name) => name.endsWith('.ratchet-lock')), false);
  } finally {
    rmSync(result.root, { recursive: true, force: true });
  }
});

test('bundle rollback never overwrites a baseline changed after publication', { timeout: 5_000 }, async () => {
  const first = fixture('4\n');
  const second = fixture('4\n');
  try {
    const child = spawn(
      process.execPath,
      ['--input-type=module', '-e', maintenanceProgram({ bundle: true, current: 3 })],
      {
        env: {
          ...process.env,
          B1: first.path,
          B2: second.path,
          BRIGHTPATH_TEST_RATCHET_PAUSE_AFTER_FIRST: '1',
          BRIGHTPATH_TEST_RATCHET_FAIL_AFTER_FIRST: '1',
        },
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    );
    let output = '';
    let concurrentChangeMade = false;
    child.stdout.on('data', (chunk) => {
      output += chunk;
      if (concurrentChangeMade || !output.includes('RATCHET_FIRST_PUBLISHED')) return;
      concurrentChangeMade = true;
      writeFileSync(first.path, '2\n');
      child.stdin.end();
    });
    child.stderr.on('data', (chunk) => { output += chunk; });
    const status = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', resolve);
    });
    assert.notEqual(status, 0, output);
    assert.match(output, /rollback failed.*changed concurrently/);
    assert.equal(readFileSync(first.path, 'utf8'), '2\n');
    assert.equal(readFileSync(second.path, 'utf8'), '4\n');
  } finally {
    rmSync(first.root, { recursive: true, force: true });
    rmSync(second.root, { recursive: true, force: true });
  }
});

// Gate [73] (INV-TENANCY-030, feature 14 FR-007/FR-015): the pre-existing migration population and the
// FR-015 history debt ceiling live in scripts/migration-review-baseline.json, which a pull request can
// co-edit. The checker binds the list to commit 68076acae8 when git history is present, but CI checkouts
// are depth 1, so these constants are the binding there: this file is a run_proof of the required
// gate-integrity workflow, and changing the population needs a visible edit here too. The ceiling may
// only fall.
const GATE73_POPULATION = Object.freeze({
  count: 264,
  sha256: '3f52824fdcfc84838c6c5cb9ed0c33c43743aeb1d61c77cc9e5a26d3b1de14d5',
  historyDebtCeiling: 43,
});

test('gate 73: the pre-existing migration population and history debt ceiling are pinned outside the baseline', () => {
  const baseline = JSON.parse(readFileSync(new URL('./migration-review-baseline.json', import.meta.url), 'utf8'));
  assert.equal(baseline.preexisting.count, GATE73_POPULATION.count);
  assert.equal(baseline.preexisting.files.length, GATE73_POPULATION.count);
  assert.equal(baseline.preexisting.sha256, GATE73_POPULATION.sha256);
  assert.equal(populationDigest(baseline.preexisting.files), GATE73_POPULATION.sha256);
  assert.ok(Number.isInteger(baseline.historyDebtCeiling), 'historyDebtCeiling is pinned');
  assert.ok(baseline.historyDebtCeiling <= GATE73_POPULATION.historyDebtCeiling, 'historyDebtCeiling only falls');
  for (const historyDebtCeiling of [undefined, null]) {
    const r = evaluate([], { ...baseline, preexisting: { ...baseline.preexisting }, historyDebtCeiling });
    assert.ok(r.problems.some((p) => p.startsWith('baseline.historyDebtCeiling must pin')), `a ${historyDebtCeiling} ceiling fails`);
  }
  // With git history (any non-shallow clone) the list must equal the migrations of 68076acae8.
  assert.deepEqual(verifyPopulationSource(baseline).problems, []);
});

test('rise-only direction: a ratio may rise, never fall, compared exactly without rounding', () => {
  const r = (numerator, denominator) => ({ numerator, denominator });
  assert.deepEqual(compareRatioFloor({ a: r(9, 10) }, { a: r(8, 10) }).regressions, []);
  assert.equal(compareRatioFloor({ a: r(9, 10) }, { a: r(8, 10) }).improvements.length, 1);
  assert.equal(compareRatioFloor({ a: r(7, 10) }, { a: r(8, 10) }).regressions.length, 1);
  assert.equal(compareRatioFloor({ a: r(99999, 100000) }, { a: r(1, 1) }).regressions.length, 1);
  const same = compareRatioFloor({ a: r(16, 20) }, { a: r(8, 10) });
  assert.deepEqual([same.regressions, same.improvements], [[], []]);
  assert.equal(compareRatioFloor({ a: r(3, 4), b: r(1, 2) }, { a: r(1, 2) }).improvements.length, 2);
  assert.deepEqual(compareRatioFloor({}, { a: r(1, 2) }), { regressions: [], improvements: [] });
});

test('rise-only direction: malformed ratios fail closed', () => {
  const r = (numerator, denominator) => ({ numerator, denominator });
  assert.throws(() => compareRatioFloor({ a: r(1, 0) }, { a: r(1, 2) }), /denominator/);
  assert.throws(() => compareRatioFloor({ a: r(3, 2) }, { a: r(1, 2) }), /numerator <= denominator/);
  assert.throws(() => compareRatioFloor({ a: r(1.5, 2) }, { a: r(1, 2) }), /non-negative safe integer/);
  assert.throws(() => compareRatioFloor({ a: r(1, 2) }, { a: { numerator: 1 } }), /denominator/);
  assert.throws(() => compareRatioFloor(null, {}), /expected an object/);
  assert.throws(() => compareRatioFloor({}, []), /expected an object/);
});

test('atomicReplace keeps the primary failure when temporary-file cleanup also fails', () => {
  const root = mkdtempSync(join(tmpdir(), 'brightpath-ratchet-atomic-'));
  try {
    const target = join(root, 'baseline.txt');
    writeFileSync(target, 'old\n');
    const primary = Object.assign(new Error('rename refused'), { code: 'EXDEV' });
    const cleanup = Object.assign(new Error('unlink refused'), { code: 'EACCES' });
    const fs = {
      writeFileSync,
      chmodSync,
      renameSync: () => {
        throw primary;
      },
      unlinkSync: () => {
        throw cleanup;
      },
    };
    assert.throws(
      () => atomicReplace(target, 'new\n', 0o644, fs),
      (error) => error instanceof AggregateError && error.errors[0] === primary && error.errors[1] === cleanup,
    );
    // Cleanup failure alone (after a successful rename) is still fatal.
    const lonely = { writeFileSync, chmodSync, renameSync: () => {}, unlinkSync: fs.unlinkSync };
    assert.throws(() => atomicReplace(target, 'new\n', 0o644, lonely), (error) => error === cleanup);
    // The real path still replaces the file and leaves no temporary behind
    // (the two injected cases above left theirs, since their unlink refused).
    const before = new Set(readdirSync(root));
    atomicReplace(target, 'new\n', 0o644);
    assert.equal(readFileSync(target, 'utf8'), 'new\n');
    assert.deepEqual(readdirSync(root).filter((name) => !before.has(name)), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
