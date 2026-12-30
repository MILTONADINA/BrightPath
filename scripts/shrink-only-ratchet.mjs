import {
  chmodSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { randomBytes } from 'node:crypto';
import { basename, dirname, resolve } from 'node:path';

function fail(label, message) {
  throw new Error(`${label}: ${message}`);
}

function nonNegativeInteger(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    fail(label, `expected a non-negative safe integer, received ${String(value)}`);
  }
  return value;
}

function exactKeys(record, keys, label) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    fail(label, 'expected an object');
  }
  const actual = Object.keys(record).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail(label, `expected exactly these keys: ${expected.join(', ')}`);
  }
}

export function compareScalarDebt(current, baseline) {
  const next = nonNegativeInteger(current, 'current debt');
  const reviewed = nonNegativeInteger(baseline, 'reviewed debt');
  return {
    regressions: next > reviewed ? [`debt grew ${reviewed} -> ${next}`] : [],
    improvements: next < reviewed ? [`debt shrank ${reviewed} -> ${next}`] : [],
  };
}

export function compareCounterDebt(current, baseline, keys) {
  exactKeys(current, keys, 'current counters');
  exactKeys(baseline, keys, 'reviewed counters');
  const regressions = [];
  const improvements = [];
  for (const key of keys) {
    const next = nonNegativeInteger(current[key], `current ${key}`);
    const reviewed = nonNegativeInteger(baseline[key], `reviewed ${key}`);
    if (next > reviewed) regressions.push(`${key} grew ${reviewed} -> ${next}`);
    if (next < reviewed) improvements.push(`${key} shrank ${reviewed} -> ${next}`);
  }
  return { regressions, improvements };
}

function asIdentityCounter(value, label) {
  if (value instanceof Map) {
    const counter = new Map();
    for (const [identity, count] of value) {
      if (typeof identity !== 'string' || identity.length === 0) {
        fail(label, 'identity keys must be non-empty strings');
      }
      counter.set(identity, nonNegativeInteger(count, `${label} ${identity}`));
    }
    return counter;
  }
  if (Array.isArray(value)) {
    const counter = new Map();
    for (const identity of value) {
      if (typeof identity !== 'string' || identity.length === 0) {
        fail(label, 'identities must be non-empty strings');
      }
      counter.set(identity, (counter.get(identity) ?? 0) + 1);
    }
    return counter;
  }
  fail(label, 'expected a Map or identity array');
}

export function compareIdentityDebt(current, baseline) {
  const next = asIdentityCounter(current, 'current identities');
  const reviewed = asIdentityCounter(baseline, 'reviewed identities');
  const regressions = [];
  const improvements = [];
  for (const identity of new Set([...reviewed.keys(), ...next.keys()])) {
    const oldCount = reviewed.get(identity) ?? 0;
    const newCount = next.get(identity) ?? 0;
    if (newCount > oldCount) {
      regressions.push(`${identity} grew ${oldCount} -> ${newCount}`);
    }
    if (newCount < oldCount) {
      improvements.push(`${identity} shrank ${oldCount} -> ${newCount}`);
    }
  }
  return { regressions, improvements };
}

export function compareIdentityRecordDebt(current, baseline, keys) {
  exactKeys(current, keys, 'current identity record');
  exactKeys(baseline, keys, 'reviewed identity record');
  const regressions = [];
  const improvements = [];
  for (const key of keys) {
    const comparison = compareIdentityDebt(current[key], baseline[key]);
    regressions.push(...comparison.regressions.map((item) => `${key}: ${item}`));
    improvements.push(...comparison.improvements.map((item) => `${key}: ${item}`));
  }
  return { regressions, improvements };
}

/**
 * Rise-only direction (the mirror of shrink-only) for a floor that may only go
 * up, such as a per-file mutation score. Each entry is a ratio
 * { numerator, denominator } compared by exact integer cross-multiplication,
 * never rounded. A baseline key absent from `current` is skipped (a partial
 * measurement neither proves nor loses a floor); a key absent from `baseline`
 * is an improvement (the floor grows by one entry).
 */
export function compareRatioFloor(current, baseline) {
  for (const [label, record] of [['current ratios', current], ['reviewed ratios', baseline]]) {
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      fail(label, 'expected an object');
    }
  }
  const ratio = (entry, label) => {
    const numerator = nonNegativeInteger(entry?.numerator, `${label} numerator`);
    const denominator = nonNegativeInteger(entry?.denominator, `${label} denominator`);
    if (denominator === 0 || numerator > denominator) {
      fail(label, `expected 0 <= numerator <= denominator > 0, received ${numerator}/${denominator}`);
    }
    return { numerator, denominator };
  };
  const regressions = [];
  const improvements = [];
  for (const key of new Set([...Object.keys(baseline), ...Object.keys(current)])) {
    if (!(key in current)) continue;
    const next = ratio(current[key], `current ${key}`);
    if (!(key in baseline)) {
      improvements.push(`${key} added ${next.numerator}/${next.denominator}`);
      continue;
    }
    const reviewed = ratio(baseline[key], `reviewed ${key}`);
    const left = next.numerator * reviewed.denominator;
    const right = reviewed.numerator * next.denominator;
    const text = `${reviewed.numerator}/${reviewed.denominator} -> ${next.numerator}/${next.denominator}`;
    if (left < right) regressions.push(`${key} fell ${text}`);
    if (left > right) improvements.push(`${key} rose ${text}`);
  }
  return { regressions, improvements };
}

const ATOMIC_REPLACE_FS = { writeFileSync, chmodSync, renameSync, unlinkSync };

/**
 * Write-temporary-then-rename. A failure to remove the temporary file is still
 * fatal, but it never replaces the error that made the replacement fail: both
 * are reported together. (A `throw` inside `finally` used to discard the
 * primary error whenever cleanup also failed.) `fs` is injectable for tests.
 */
export function atomicReplace(path, contents, mode, fs = ATOMIC_REPLACE_FS) {
  const absolute = resolve(path);
  const temporary = resolve(
    dirname(absolute),
    `.${basename(absolute)}.ratchet-${process.pid}-${randomBytes(8).toString('hex')}`,
  );
  let cleanupError = null;
  const removeTemporary = () => {
    try {
      fs.unlinkSync(temporary);
    } catch (error) {
      if (error?.code !== 'ENOENT') cleanupError = error;
    }
  };
  try {
    fs.writeFileSync(temporary, contents, { encoding: 'utf8', flag: 'wx', mode });
    fs.chmodSync(temporary, mode);
    fs.renameSync(temporary, absolute);
  } catch (error) {
    removeTemporary();
    if (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        `atomic replace of ${absolute} failed and its temporary file could not be removed`,
      );
    }
    throw error;
  }
  removeTemporary();
  if (cleanupError) throw cleanupError;
}

function stableStamp(path) {
  const stat = lstatSync(path, { bigint: true });
  if (!stat.isFile()) throw new Error('reviewed baseline is not a regular file');
  return {
    dev: stat.dev,
    ino: stat.ino,
    mode: stat.mode,
    size: stat.size,
    mtimeNs: stat.mtimeNs,
    ctimeNs: stat.ctimeNs,
  };
}

function sameStamp(left, right) {
  return Object.keys(left).every((key) => left[key] === right[key]);
}

function readStableSnapshot(path, label) {
  const absolute = resolve(path);
  let before;
  let contents;
  let after;
  let stat;
  try {
    before = stableStamp(absolute);
    contents = readFileSync(absolute, 'utf8');
    after = stableStamp(absolute);
    stat = lstatSync(absolute);
  } catch (error) {
    fail(label, `cannot read an existing reviewed baseline (${error.message})`);
  }
  if (!sameStamp(before, after)) {
    fail(label, 'reviewed baseline changed while it was being read');
  }
  return { contents, stamp: after, stat };
}

function lockDirectory(path) {
  const absolute = resolve(path);
  return resolve(dirname(absolute), `.${basename(absolute)}.ratchet-lock`);
}

function acquirePublicationLocks(paths) {
  const token = `${process.pid}-${randomBytes(16).toString('hex')}`;
  const acquired = [];
  try {
    for (const path of [...new Set(paths.map((value) => resolve(value)))].sort()) {
      const directory = lockDirectory(path);
      try {
        mkdirSync(directory, { mode: 0o700 });
      } catch (error) {
        if (error?.code === 'EEXIST') {
          fail(path, 'another ratchet-maintenance publication holds the exclusive lock');
        }
        throw error;
      }
      const owner = resolve(directory, 'owner');
      try {
        writeFileSync(owner, `${token}\n`, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
      } catch (error) {
        try {
          rmdirSync(directory);
        } catch {
          // A failed owner record is already fail-closed. Leave an unexpected
          // non-empty directory in place rather than deleting someone else's.
        }
        throw error;
      }
      acquired.push({ directory, owner, token });
    }
  } catch (error) {
    releasePublicationLocks(acquired);
    throw error;
  }
  return acquired;
}

function releasePublicationLocks(acquired) {
  const failures = [];
  for (const lock of [...acquired].reverse()) {
    try {
      const owner = readFileSync(lock.owner, 'utf8');
      if (owner !== `${lock.token}\n`) {
        failures.push(`${lock.directory}: lock ownership changed`);
        continue;
      }
      unlinkSync(lock.owner);
      rmdirSync(lock.directory);
    } catch (error) {
      failures.push(`${lock.directory}: ${error.message}`);
    }
  }
  if (failures.length) fail('ratchet lock release', failures.join('; '));
}

function withPublicationLocks(paths, publish) {
  const locks = acquirePublicationLocks(paths);
  let result;
  let publicationError;
  try {
    result = publish();
  } catch (error) {
    publicationError = error;
  }
  let releaseError;
  try {
    releasePublicationLocks(locks);
  } catch (error) {
    releaseError = error;
  }
  if (publicationError) {
    if (releaseError) {
      throw new Error(`${publicationError.message}; additionally ${releaseError.message}`);
    }
    throw publicationError;
  }
  if (releaseError) throw releaseError;
  return result;
}

function testOnlyPause(flag, marker) {
  if (process.env[flag] !== '1') return;
  process.stdout.write(`${marker}\n`);
  // A hostile CLI proof holds stdin open, lets a concurrent stricter update
  // publish, then closes stdin. In normal execution stdin is already at EOF;
  // this seam can delay or fail a command, never make it accept wider debt.
  readFileSync(0);
}

function testOnlyPauseAfterPreparation() {
  testOnlyPause('BRIGHTPATH_TEST_RATCHET_PAUSE_AFTER_PREPARE', 'RATCHET_PREPARED');
}

function validVerdict(result, label) {
  if (!result || !Array.isArray(result.regressions) || !Array.isArray(result.improvements)) {
    fail(label, 'ratchet comparator returned an invalid verdict');
  }
  return result;
}

function prepareShrinkOnlyRatchet({
  baselinePath,
  current,
  parseBaseline,
  compare,
  serialize,
  label = baselinePath,
}) {
  const snapshot = readStableSnapshot(baselinePath, label);
  const original = snapshot.contents;
  const stat = snapshot.stat;

  let baseline;
  try {
    baseline = parseBaseline(original);
  } catch (error) {
    fail(label, `reviewed baseline is malformed (${error.message})`);
  }

  const result = validVerdict(compare(current, baseline), label);
  if (result.regressions.length > 0) {
    fail(label, `refusing baseline growth or identity replacement: ${result.regressions.join('; ')}`);
  }
  if (result.improvements.length === 0) {
    return {
      baselinePath,
      baseline,
      changed: false,
      current,
      label,
      original,
      stamp: snapshot.stamp,
      stat,
    };
  }

  const next = serialize(current, baseline, original);
  if (typeof next !== 'string' || next.length === 0) {
    fail(label, 'serializer did not produce a non-empty baseline');
  }
  if (next === original) {
    fail(label, 'strict improvement serialized to the existing bytes');
  }

  // The serializer is part of the maintenance trust boundary. A correct
  // comparator is not enough when the bytes it approved can encode a wider or
  // malformed value. Parse the candidate with the production parser and
  // require it to represent exactly the measured current debt before any
  // replacement is attempted.
  let serializedBaseline;
  try {
    serializedBaseline = parseBaseline(next);
  } catch (error) {
    fail(label, `serializer produced a malformed baseline (${error.message})`);
  }
  const roundTrip = validVerdict(compare(current, serializedBaseline), label);
  if (roundTrip.regressions.length > 0 || roundTrip.improvements.length > 0) {
    fail(
      label,
      'serializer did not round-trip to the measured current debt: ' +
        [...roundTrip.regressions, ...roundTrip.improvements].join('; '),
    );
  }

  return {
    baselinePath,
    baseline,
    changed: true,
    current,
    label,
    next,
    original,
    stamp: snapshot.stamp,
    stat,
  };
}

function assertPreparedIsCurrent(prepared) {
  const live = readStableSnapshot(prepared.baselinePath, prepared.label);
  if (live.contents !== prepared.original || !sameStamp(live.stamp, prepared.stamp)) {
    fail(
      prepared.label,
      'reviewed baseline changed after preparation; refusing a stale maintenance publication',
    );
  }
}

function restorePrepared(prepared, published) {
  const live = readStableSnapshot(prepared.baselinePath, prepared.label);
  if (live.contents !== prepared.next || !sameStamp(live.stamp, published.stamp)) {
    fail(
      prepared.label,
      'published baseline changed concurrently; refusing to overwrite it during rollback',
    );
  }
  atomicReplace(prepared.baselinePath, prepared.original, prepared.stat.mode & 0o777);
  utimesSync(prepared.baselinePath, prepared.stat.atime, prepared.stat.mtime);
}

/**
 * The only supported ratchet-maintenance transition:
 * reviewed debt -> a strict subset/lower counter. Equality is deliberately a
 * byte-for-byte no-op, and a missing or malformed reviewed baseline is fatal.
 */
export function updateShrinkOnlyRatchet({
  baselinePath,
  current,
  parseBaseline,
  compare,
  serialize,
  label = baselinePath,
}) {
  const prepared = prepareShrinkOnlyRatchet({
    baselinePath,
    current,
    parseBaseline,
    compare,
    serialize,
    label,
  });
  if (!prepared.changed) {
    return { changed: false, baseline: prepared.baseline, reason: 'unchanged' };
  }
  testOnlyPauseAfterPreparation();
  withPublicationLocks([baselinePath], () => {
    assertPreparedIsCurrent(prepared);
    atomicReplace(baselinePath, prepared.next, prepared.stat.mode & 0o777);
  });
  return { changed: true, baseline: prepared.baseline, reason: 'tightened' };
}

/**
 * Prepare every member before replacing any, then roll every attempted member
 * back if a later replacement fails. This is the paired-baseline equivalent of
 * the single-file transition above: a malformed second baseline or a failed
 * second write cannot strand a newly tightened first half.
 *
 * Failure-injection hooks can only pause or throw after a real replacement;
 * callers cannot substitute publication behavior.
 */
export function updateShrinkOnlyRatchetBundle({ entries }) {
  if (!Array.isArray(entries) || entries.length < 2) {
    fail('ratchet bundle', 'expected at least two baseline transitions');
  }
  const paths = entries.map((entry) => resolve(entry.baselinePath));
  if (new Set(paths).size !== paths.length) {
    fail('ratchet bundle', 'baseline paths must be distinct');
  }
  const prepared = entries.map(prepareShrinkOnlyRatchet);
  const changed = prepared.filter((entry) => entry.changed);
  if (changed.length === 0) {
    return {
      changed: false,
      transitions: prepared.map((entry) => ({
        changed: false,
        baseline: entry.baseline,
        reason: 'unchanged',
      })),
    };
  }

  testOnlyPauseAfterPreparation();
  withPublicationLocks(paths, () => {
    for (const entry of prepared) assertPreparedIsCurrent(entry);
    const attempted = [];
    try {
      for (const entry of changed) {
        atomicReplace(entry.baselinePath, entry.next, entry.stat.mode & 0o777);
        attempted.push({
          entry,
          published: readStableSnapshot(entry.baselinePath, entry.label),
        });
        if (attempted.length === 1) {
          testOnlyPause('BRIGHTPATH_TEST_RATCHET_PAUSE_AFTER_FIRST', 'RATCHET_FIRST_PUBLISHED');
          if (process.env.BRIGHTPATH_TEST_RATCHET_FAIL_AFTER_FIRST === '1') {
            throw new Error('injected second paired-baseline replacement failure');
          }
        }
      }
    } catch (error) {
      const rollbackErrors = [];
      for (const { entry, published } of attempted.reverse()) {
        try {
          restorePrepared(entry, published);
        } catch (rollbackError) {
          rollbackErrors.push(`${entry.label}: ${rollbackError.message}`);
        }
      }
      fail(
        'ratchet bundle',
        `paired replacement failed (${error.message})` +
          (rollbackErrors.length ? `; rollback failed: ${rollbackErrors.join('; ')}` : '; originals restored'),
      );
    }
  });

  return {
    changed: true,
    transitions: prepared.map((entry) => ({
      changed: entry.changed,
      baseline: entry.baseline,
      reason: entry.changed ? 'tightened' : 'unchanged',
    })),
  };
}
