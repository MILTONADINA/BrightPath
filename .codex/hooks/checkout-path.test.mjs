import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdtempSync,
  mkdirSync,
  realpathSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkoutPath } from './checkout-path.mjs';

const HOOK_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HOOK_DIR, '..', '..');

function tempTree(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'checkout-path-hook-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test('primary-checkout path resolves independently of process cwd', () => {
  assert.deepEqual(
    checkoutPath(path.join(REPO_ROOT, 'backend/src/auth/auth.service.ts')),
    {
      repoRoot: REPO_ROOT,
      relative: 'backend/src/auth/auth.service.ts',
    },
  );
});

test('worktree and sibling checkout names retain their own root', () => {
  for (const relativeRoot of [
    '.claude/worktrees/audit-fix',
    'BrightPath-edge',
  ]) {
    const repoRoot = path.join('/tmp/example', relativeRoot);
    assert.deepEqual(
      checkoutPath(path.join(repoRoot, 'apps/portal/src/pages/X.tsx')),
      { repoRoot, relative: 'apps/portal/src/pages/X.tsx' },
    );
  }
});

test('all three post-edit hooks consume the common checkout resolver', () => {
  for (const name of [
    'lint-on-edit.mjs',
    'openapi-staleness.mjs',
    'module-spec-runner.mjs',
  ]) {
    const source = readFileSync(path.join(HOOK_DIR, name), 'utf8');
    assert.match(source, /import \{ checkoutPath \} from '\.\/checkout-path\.mjs'/);
    assert.doesNotMatch(source, /relative\(cwd/);
  }
});

test('module-spec hook runs from a sibling checkout while invoked elsewhere', (t) => {
  const root = tempTree(t);
  const repoRoot = path.join(root, 'BrightPath-edge');
  const backend = path.join(repoRoot, 'backend');
  const source = path.join(backend, 'src/finance/amount.helper.ts');
  const bin = path.join(root, 'bin');
  const marker = path.join(root, 'npx-invocation');
  mkdirSync(path.dirname(source), { recursive: true });
  mkdirSync(bin);
  writeFileSync(source, 'export const amount = 1;\n');
  writeFileSync(
    path.join(bin, 'npx'),
    `#!/bin/sh\nprintf '%s\\n' "$PWD|$*" > "$HOOK_MARKER"\nexit 0\n`,
    { mode: 0o755 },
  );
  const result = spawnSync(
    process.execPath,
    [path.join(HOOK_DIR, 'module-spec-runner.mjs')],
    {
      cwd: path.join(root),
      input: JSON.stringify({ tool_input: { file_path: source } }),
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${bin}${path.delimiter}${process.env.PATH ?? ''}`,
        HOOK_MARKER: marker,
      },
    },
  );
  assert.equal(result.status, 0, result.stderr);
  const [observedCwd, observedArgs] = readFileSync(marker, 'utf8').trim().split('|');
  assert.equal(realpathSync(observedCwd), realpathSync(backend));
  assert.equal(observedArgs, 'jest src/finance --silent --passWithNoTests --maxWorkers=2');
});

test('lint hook classifies a subdirectory-started sibling checkout edit', (t) => {
  const root = tempTree(t);
  const repoRoot = path.join(root, 'BrightPath-edge');
  const portal = path.join(repoRoot, 'apps/portal');
  const source = path.join(portal, 'src/pages/X.tsx');
  const bin = path.join(root, 'bin');
  const marker = path.join(root, 'npx-invocation');
  mkdirSync(path.dirname(source), { recursive: true });
  mkdirSync(bin);
  writeFileSync(source, 'export const X = 1;\n');
  writeFileSync(
    path.join(bin, 'npx'),
    `#!/bin/sh\nprintf '%s\\n' "$PWD|$*" > "$HOOK_MARKER"\nexit 0\n`,
    { mode: 0o755 },
  );
  const result = spawnSync(
    process.execPath,
    [path.join(HOOK_DIR, 'lint-on-edit.mjs')],
    {
      cwd: path.dirname(source),
      input: JSON.stringify({ tool_input: { file_path: source } }),
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${bin}${path.delimiter}${process.env.PATH ?? ''}`,
        HOOK_MARKER: marker,
      },
    },
  );
  assert.equal(result.status, 0, result.stderr);
  const [observedCwd, observedArgs] = readFileSync(marker, 'utf8').trim().split('|');
  assert.equal(realpathSync(observedCwd), realpathSync(portal));
  assert.equal(
    observedArgs,
    '--no-install eslint src/pages/X.tsx --max-warnings=0 --no-error-on-unmatched-pattern',
  );
});
