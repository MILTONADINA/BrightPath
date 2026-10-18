#!/usr/bin/env node
import { strict as assert } from 'node:assert';
import test from 'node:test';

import {
  diagnosticDigest,
  diagnosticMultiset,
  multisetTotal,
  newDiagnosticOccurrences,
  parseBaseline,
  parseTscDiagnostics,
  serializeBaseline,
} from './portal-typecheck-diagnostics.mjs';

const A = 'src/legacy.ts(10,2): error TS2322: Type string is not assignable to number.';
const B = 'src/other.ts(3,4): error TS2345: Argument of type string is not assignable.';
const C = 'src/new-production.ts(8,9): error TS2305: Module has no exported member foo.';

test('diagnostic identity excludes line and column but retains file, code, and message', () => {
  const [first] = parseTscDiagnostics(A);
  const [moved] = parseTscDiagnostics(
    'src/legacy.ts(999,77): error TS2322: Type string is not assignable to number.',
  );
  assert.equal(first.file, 'apps/portal/src/legacy.ts');
  assert.equal(diagnosticDigest(first), diagnosticDigest(moved));

  const [changedCode] = parseTscDiagnostics(
    'src/legacy.ts(10,2): error TS2345: Type string is not assignable to number.',
  );
  assert.notEqual(diagnosticDigest(first), diagnosticDigest(changedCode));
});

test('indented TypeScript detail is normalized into the diagnostic message', () => {
  const [diagnostic] = parseTscDiagnostics(
    'src/legacy.ts(1,1): error TS2322: No overload matches.\n' +
      '  Overload 1 failed.\n    Type string is not assignable.\n',
  );
  assert.equal(
    diagnostic.message,
    'No overload matches. Overload 1 failed. Type string is not assignable.',
  );
});

test('the content-addressed baseline round-trips multiplicity', () => {
  const current = diagnosticMultiset(parseTscDiagnostics(`${A}\n${A}\n${B}\n`));
  const parsed = parseBaseline(serializeBaseline(current));
  assert.equal(current.size, 2);
  assert.equal(multisetTotal(parsed), 3);
  assert.deepEqual(
    [...parsed.values()].sort((left, right) => left - right),
    [1, 2],
  );
});

test('a malformed, duplicate, or unsorted identity baseline fails closed', () => {
  const valid = serializeBaseline(diagnosticMultiset(parseTscDiagnostics(A)));
  const record = valid.split('\n').find((line) => /^[a-f0-9]{64}\t/.test(line));
  assert.throws(() => parseBaseline('42\n'), /missing/);
  assert.throws(() => parseBaseline(`${valid}${record}\n`), /unique and sorted/);
  assert.throws(() => parseBaseline(valid.replace('\t1', '\t0')), /invalid/);
});

test('removing legacy diagnostic occurrences is allowed', () => {
  const baseline = diagnosticMultiset(parseTscDiagnostics(`${A}\n${A}\n${B}`));
  const baselineCounts = new Map(
    [...baseline].map(([digest, entry]) => [digest, entry.count]),
  );
  const current = diagnosticMultiset(parseTscDiagnostics(A));
  assert.deepEqual(newDiagnosticOccurrences(current, baselineCounts), []);
});

test('a novel diagnostic swap fails at an equal or lower scalar count', () => {
  const baseline = diagnosticMultiset(parseTscDiagnostics(`${A}\n${B}`));
  const baselineCounts = new Map(
    [...baseline].map(([digest, entry]) => [digest, entry.count]),
  );
  for (const output of [`${A}\n${C}`, C]) {
    const violations = newDiagnosticOccurrences(
      diagnosticMultiset(parseTscDiagnostics(output)),
      baselineCounts,
    );
    assert.equal(violations.length, 1);
    assert.equal(violations[0].diagnostic.file, 'apps/portal/src/new-production.ts');
  }
});

test('increasing multiplicity of an existing identity also fails', () => {
  const baseline = diagnosticMultiset(parseTscDiagnostics(A));
  const baselineCounts = new Map(
    [...baseline].map(([digest, entry]) => [digest, entry.count]),
  );
  const current = diagnosticMultiset(parseTscDiagnostics(`${A}\n${A}`));
  const [violation] = newDiagnosticOccurrences(current, baselineCounts);
  assert.equal(violation.added, 1);
});
