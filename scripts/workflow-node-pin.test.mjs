// Spec clause: INV-VERIFY-050 (every actions/setup-node step is pinned exactly; one disclosed exception).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// `node-version: 24` floats to the newest 24.x, so an unreviewed upstream release can change
// required checks under every PR at once. Every actions/setup-node step MUST pin an exact
// MAJOR.MINOR.PATCH; moving the pin is a reviewed change to this repository. (The
// `free(): invalid next size` crash first blamed on v24.22.0 reproduced on 24.21.0 too; its
// cause was an encoded stdin read, guarded by scripts/stdin-read-encoding.test.mjs.)
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '.github', 'workflows');
const EXACT = /^\d+\.\d+\.\d+$/;

// Explicit allow-list: file -> reason. Only the listed (file, raw value) pairs may be non-exact.
const ALLOWED = [
  // Compatibility matrix job `a11y` runs on Node 20.x on purpose; the step reads the matrix value.
  { file: 'accessibility.yml', value: '${{ matrix.node-version }}', why: 'matrix expression resolved from node-version: [20.x]' },
];

// GitHub runs both .yml and .yaml workflow files.
export const isWorkflowFile = (f) => /\.ya?ml$/.test(f);

const indentOf = (l) => l.match(/^\s*/)[0].length;

// Returns [{ line, value }] for each actions/setup-node step; value is null when absent.
export function setupNodeSteps(src) {
  const lines = src.split('\n');
  const out = [];
  lines.forEach((line, i) => {
    const m = line.match(/^(\s*)(-\s+)?uses:\s*(['"]?)actions\/setup-node@/);
    if (!m) return;
    const dashIndent = m[2] ? m[1].length : indentOf(line) - 2;
    // Walk back to the first line of the step when `uses:` is not its first key.
    let start = i;
    if (!m[2]) {
      while (start > 0 && !(/^\s*-\s/.test(lines[start]) && indentOf(lines[start]) === dashIndent)) start--;
    }
    let end = i + 1;
    while (end < lines.length && !(/^\s*-\s/.test(lines[end]) && indentOf(lines[end]) <= dashIndent)) end++;
    // Only the step's `with:` input reaches setup-node; a `node-version` under `env:` or any
    // other key does not, so read the inline `with: { ... }` map or the block under `with:`.
    let value = null;
    const step = lines.slice(start, end);
    const w = step.findIndex((l) => /^\s*(-\s+)?with:/.test(l) && !l.trim().startsWith('#'));
    if (w !== -1) {
      const inline = step[w].match(/with:\s*\{.*?\bnode-version:\s*([^,}]*?)\s*[,}]/);
      const withIndent = step[w].match(/^(\s*)(-\s+)?/)[0].length;
      const block = [];
      for (const l of step.slice(w + 1)) {
        if (l.trim() && indentOf(l) <= withIndent) break;
        block.push(l);
      }
      const v = inline ?? block.filter((l) => !l.trim().startsWith('#')).map((l) => l.match(/^\s*node-version:\s*(.*?)\s*$/)).find(Boolean);
      if (v) value = v[1].replace(/^(['"])(.*)\1$/, '$2');
    }
    out.push({ line: i + 1, value });
  });
  return out;
}

// Raw mentions of the action anywhere; must equal the detected steps so no spelling escapes.
export const countMentions = (src) => (src.match(/actions\/setup-node@/g) ?? []).length;

export function violations(file, src) {
  return setupNodeSteps(src)
    .filter((s) => !(s.value && EXACT.test(s.value)))
    .filter((s) => !ALLOWED.some((a) => a.file === file && a.value === s.value))
    .map((s) => `${file}:${s.line} node-version ${JSON.stringify(s.value)} is not an exact MAJOR.MINOR.PATCH`);
}

const step = (v) => `jobs:\n  j:\n    steps:\n      - uses: actions/setup-node@v7\n        with:\n          node-version: ${v}\n`;

test('fixture: floating 24 is rejected', () => {
  assert.equal(violations('x.yml', step('24')).length, 1);
  assert.equal(violations('x.yml', step("'24'")).length, 1);
});
test('fixture: 24.21 is rejected', () => {
  assert.equal(violations('x.yml', step('24.21')).length, 1);
});
test('fixture: 24.21.0 is accepted (bare, quoted, inline flow map)', () => {
  assert.deepEqual(violations('x.yml', step('24.21.0')), []);
  assert.deepEqual(violations('x.yml', step('"24.21.0"')), []);
  assert.deepEqual(violations('x.yml', '    steps:\n      - uses: actions/setup-node@v7\n        with: { node-version: 24.21.0 }\n'), []);
});
test('fixture: a setup-node step without node-version is rejected', () => {
  assert.equal(violations('x.yml', '    steps:\n      - uses: actions/setup-node@v7\n      - run: true\n').length, 1);
});
test('fixture: a node-version outside the with map does not count', () => {
  const envOnly = '    steps:\n      - uses: actions/setup-node@v7\n        env:\n          node-version: 24.21.0\n';
  assert.equal(violations('x.yml', envOnly).length, 1);
  const envAndFloatingWith = '    steps:\n      - uses: actions/setup-node@v7\n        env: { node-version: 24.21.0 }\n        with:\n          node-version: 24\n';
  assert.equal(violations('x.yml', envAndFloatingWith).length, 1);
});
test('fixture: allow-list is per file and exact value', () => {
  assert.equal(violations('other.yml', step('${{ matrix.node-version }}')).length, 1);
});
test('fixture: quoted action names are still seen as setup-node steps', () => {
  for (const q of ['"', "'"]) {
    const src = `    steps:\n      - uses: ${q}actions/setup-node@v7${q}\n        with:\n          node-version: 24\n`;
    assert.equal(violations('x.yml', src).length, 1, `quote ${q}`);
  }
});
test('fixture: every setup-node mention is a detected step', () => {
  assert.equal(setupNodeSteps('      - uses: actions/setup-node@v7\n').length, countMentions('      - uses: actions/setup-node@v7\n'));
  assert.notEqual(setupNodeSteps('      - uses: x/y # actions/setup-node@v7\n').length, countMentions('      - uses: x/y # actions/setup-node@v7\n'));
});
test('fixture: both .yml and .yaml are scanned as workflows', () => {
  const names = ['a.yml', 'b.yaml', 'c.txt', 'd.yml.bak', 'e.yamlx'];
  assert.deepEqual(names.filter(isWorkflowFile), ['a.yml', 'b.yaml']);
  assert.equal(violations('foo.yaml', step('24')).length, 1);
});

const files = readdirSync(dir).filter(isWorkflowFile);
const all = files.map((f) => ({ f, src: readFileSync(join(dir, f), 'utf8') }));

test('floor: scanned workflows and setup-node steps are non-trivial', () => {
  const steps = all.reduce((n, { src }) => n + setupNodeSteps(src).length, 0);
  assert.ok(files.length >= 20, `only ${files.length} workflows scanned`);
  assert.ok(steps >= 25, `only ${steps} setup-node steps scanned`);
});

test('every actions/setup-node mention in a workflow is a detected step', () => {
  const bad = all.filter(({ src }) => setupNodeSteps(src).length !== countMentions(src)).map(({ f }) => f);
  assert.deepEqual(bad, []);
});

test('every setup-node step pins an exact version', () => {
  const bad = all.flatMap(({ f, src }) => violations(f, src));
  assert.deepEqual(bad, []);
});

test('allow-list entries are still needed', () => {
  for (const a of ALLOWED) {
    const src = all.find((x) => x.f === a.file)?.src ?? '';
    assert.ok(setupNodeSteps(src).some((s) => s.value === a.value), `stale allow-list entry ${a.file}`);
  }
});

// A job on the local runner gets the image's system Node before setup-node, and for its whole run
// when it skips setup-node (2026-12-10: Node 22.20.0 / npm 10.9.3 rejected dev's lockfile). So the
// image tag, the image's build check and its job-started hook MUST all name the workflows' pin, and
// the build check and the hook MUST name the same npm.
const runnerDir = join(dirname(fileURLToPath(import.meta.url)), 'ops', 'runner');

export function runnerPins(dockerfile, hook) {
  const one = (src, re) => src.match(re)?.[1] ?? null;
  return {
    image: one(dockerfile, /^FROM node:(\d+\.\d+\.\d+)-[a-z0-9-]+@sha256:[0-9a-f]{64} AS node$/m),
    build: one(dockerfile, /\[ "\$\(node --version\)" = "v(\d+\.\d+\.\d+)" \]/),
    hook: one(hook, /^want_node=v(\d+\.\d+\.\d+)$/m),
    npmBuild: one(dockerfile, /\[ "\$\(npm --version\)" = "(\d+\.\d+\.\d+)" \]/),
    npmHook: one(hook, /^want_npm=(\d+\.\d+\.\d+)$/m),
  };
}

test('fixture: runner pins are read from the image tag, its build check and the hook', () => {
  const df = `FROM node:24.21.0-bookworm-slim@sha256:${'a'.repeat(64)} AS node\n`
    + 'RUN [ "$(node --version)" = "v24.21.0" ] \\\n    && [ "$(npm --version)" = "11.19.0" ]\n';
  assert.deepEqual(runnerPins(df, 'want_node=v24.21.0\nwant_npm=11.19.0\n'),
    { image: '24.21.0', build: '24.21.0', hook: '24.21.0', npmBuild: '11.19.0', npmHook: '11.19.0' });
  assert.equal(runnerPins('FROM node:24-bookworm-slim AS node\n', '').image, null, 'a floating tag is not a pin');
  assert.equal(runnerPins('FROM node:24.21.0-bookworm-slim AS node\n', '').image, null, 'a tag without a digest is not a pin');
});

test('the runner image, its build check and its job-started hook pin the workflows\' Node and one npm', () => {
  const pins = new Set(all.flatMap(({ src }) => setupNodeSteps(src).map((s) => s.value)).filter((v) => v && EXACT.test(v)));
  assert.equal(pins.size, 1, `workflows pin more than one exact Node: ${[...pins].join(', ')}`);
  const [pin] = pins;
  const got = runnerPins(readFileSync(join(runnerDir, 'Dockerfile'), 'utf8'), readFileSync(join(runnerDir, 'job-started.sh'), 'utf8'));
  assert.deepEqual({ image: got.image, build: got.build, hook: got.hook }, { image: pin, build: pin, hook: pin });
  assert.ok(got.npmBuild, 'the runner image does not check its npm version');
  assert.equal(got.npmHook, got.npmBuild, 'the hook and the image build check name different npm versions');
});

test('accessibility.yml matrix node-version is exactly [20.x] (the disclosed exception)', () => {
  const src = all.find((x) => x.f === 'accessibility.yml')?.src ?? '';
  const lists = [...src.matchAll(/^\s*node-version:\s*\[(.*?)\]\s*$/gm)].map((m) => m[1].split(',').map((s) => s.trim().replace(/^(['"])(.*)\1$/, '$2')));
  assert.deepEqual(lists, [['20.x']]);
});

// The floor registered in workflow-guard-tests.yml must equal the real test count, so deleting a
// test cannot pass under a looser floor. Every test is a top-level test( call in this file.
test('registered floor equals the real test count', () => {
  const guard = readFileSync(join(dir, 'workflow-guard-tests.yml'), 'utf8');
  const m = guard.match(/run_proof scripts\/workflow-node-pin\.test\.mjs (\d+)/);
  assert.ok(m, 'floor registration missing from workflow-guard-tests.yml');
  const own = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  assert.equal(Number(m[1]), [...own.matchAll(/^test\(/gm)].length);
});
