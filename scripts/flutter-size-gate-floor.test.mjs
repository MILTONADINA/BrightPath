#!/usr/bin/env node
/**
 * Behavioural proof that the Flutter CI file-size gate cannot certify a tree it
 * never read (INV-VERIFY-012 / INV-VERIFY-013).
 *
 * The step is an ABSENCE claim: "no Dart file under lib/ exceeds 200 lines".
 * As written before this proof existed it was
 *
 *     over=$(find lib -name "*.dart" ... | awk '$1 > 200 {print}' || true)
 *     if [ -n "$over" ]; then ... exit 1; fi
 *
 * so a missing or relocated lib/ produced an empty `over` and the step exited 0
 * — the same tree walked 60 lines earlier in the SAME job by the
 * coverage-surface step, which does fail closed on an empty result.
 *
 * The script is EXECUTED here, not merely pattern-matched: a static assertion
 * about the presence of a floor is itself unfalsifiable if the floor is
 * unreachable.
 */
import { mkdtempSync } from './test-temp-root.mjs';
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const WORKFLOW = '.github/workflows/flutter-ci.yml';
const STEP_NAME = 'Enforce file-size limit (200 lines)';

/** The dedented body of the named step's `run:` block. */
export function stepRunScript(yaml, stepName) {
  const lines = yaml.split('\n');
  const start = lines.findIndex((line) => line.includes(`- name: ${stepName}`));
  assert.notEqual(start, -1, `step "${stepName}" is missing from ${WORKFLOW}`);
  const stepIndent = lines[start].indexOf('- name:');

  let runIndex = -1;
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() && line.search(/\S/) <= stepIndent) break;
    if (/^\s*run:\s*\|/.test(line)) {
      runIndex = i;
      break;
    }
  }
  assert.notEqual(runIndex, -1, `step "${stepName}" has no block "run: |"`);

  const body = [];
  let bodyIndent = null;
  for (let i = runIndex + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim()) {
      body.push('');
      continue;
    }
    const indent = line.search(/\S/);
    if (bodyIndent === null) bodyIndent = indent;
    if (indent < bodyIndent) break;
    body.push(line.slice(bodyIndent));
  }
  return body.join('\n');
}

const script = stepRunScript(readFileSync(WORKFLOW, 'utf8'), STEP_NAME);

function runIn(prepare) {
  const root = mkdtempSync(join(tmpdir(), 'flutter-size-gate-'));
  prepare(root);
  try {
    const stdout = execFileSync('bash', ['-c', script], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { status: 0, stdout };
  } catch (error) {
    return { status: error.status ?? 1, stdout: `${error.stdout ?? ''}${error.stderr ?? ''}` };
  }
}

function seedLibrary(root, { count = 250, oversizedLines = 0 } = {}) {
  mkdirSync(join(root, 'lib'), { recursive: true });
  for (let i = 0; i < count; i += 1) {
    writeFileSync(join(root, 'lib', `f${i}.dart`), 'void f() {}\n');
  }
  if (oversizedLines > 0) {
    writeFileSync(join(root, 'lib', 'big.dart'), '// x\n'.repeat(oversizedLines));
  }
}

test('an empty lib/ fails the size gate instead of certifying it', () => {
  const result = runIn((root) => mkdirSync(join(root, 'lib')));
  assert.notEqual(result.status, 0, `an empty walk passed the size gate:\n${result.stdout}`);
  assert.match(result.stdout, /scanned only 0 Dart files|expected >= 200/);
});

test('a missing lib/ fails the size gate', () => {
  const result = runIn(() => {});
  assert.notEqual(result.status, 0, `a missing tree passed the size gate:\n${result.stdout}`);
});

test('a lib/ smaller than the floor fails even when every file is compliant', () => {
  const result = runIn((root) => seedLibrary(root, { count: 10 }));
  assert.notEqual(result.status, 0, `a shrunken walk passed the size gate:\n${result.stdout}`);
});

test('a healthy lib/ with no oversized file passes and reports what it walked', () => {
  const result = runIn((root) => seedLibrary(root));
  assert.equal(result.status, 0, result.stdout);
  assert.match(result.stdout, /walked 250 Dart files/);
});

test('a single file over 200 lines still fails', () => {
  const result = runIn((root) => seedLibrary(root, { oversizedLines: 201 }));
  assert.notEqual(result.status, 0, `an oversized file passed the size gate:\n${result.stdout}`);
  assert.match(result.stdout, /big\.dart/);
});

test('the step does not mask a broken walk with || true', () => {
  assert.ok(!/\|\|\s*true/.test(script), 'the size gate still swallows failures with || true');
  assert.match(script, /set -euo pipefail/);
});
