// Regression suite for the god-file PreToolUse guard.
//
// Why it exists: the guard was registered in .claude/settings.json and had no
// test in EITHER direction — nothing proved it still blocked an over-limit
// write, and nothing proved it admitted a legitimate one. It was silently
// inert for every session whose cwd was not the repo root (and for every
// worktree checkout), and no check could see that.
//
// The hook is driven as a real subprocess, exactly the way the harness runs it,
// because that is the behaviour that ships.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const HOOK = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'god-files-guard.mjs',
);
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function runHook(payload, cwd = REPO_ROOT) {
  const result = spawnSync(process.execPath, [HOOK], {
    cwd,
    input: JSON.stringify(payload),
    encoding: 'utf8',
  });
  return { status: result.status, stderr: result.stderr ?? '' };
}

function lines(count) {
  return `${'const x = 1;\n'.repeat(count)}`;
}

function write(payload) {
  return { tool_name: 'Write', tool_input: payload };
}

function tempTree(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'god-files-guard-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function seed(root, relativePath, lineCount) {
  const absolute = path.join(root, relativePath);
  mkdirSync(path.dirname(absolute), { recursive: true });
  writeFileSync(absolute, lines(lineCount));
  return absolute;
}

test('an over-limit portal Write is refused from the repo root', () => {
  const result = runHook(
    write({ file_path: path.join(REPO_ROOT, 'apps/portal/src/pages/Huge.tsx'), content: lines(399) }),
  );
  assert.equal(result.status, 2);
  assert.match(result.stderr, /portal file limit 300/);
});

test('the same over-limit Write is refused when the session cwd is a subdirectory', () => {
  // The regression: process.cwd()-relative classification made the guard exit 0
  // for this identical payload whenever a session ran from apps/flutter.
  for (const cwd of ['apps/flutter', 'backend', 'apps/portal/src']) {
    const result = runHook(
      write({
        file_path: path.join(REPO_ROOT, 'apps/portal/src/pages/Huge.tsx'),
        content: lines(399),
      }),
      path.join(REPO_ROOT, cwd),
    );
    assert.equal(result.status, 2, `cwd ${cwd} admitted a 399-line portal file`);
    assert.match(result.stderr, /portal file limit 300/);
  }
});

test('an over-limit backend service inside a worktree checkout is refused', (t) => {
  const root = tempTree(t);
  const target = path.join(root, '.claude/worktrees/portal-test-fixes/backend/src/x.service.ts');
  mkdirSync(path.dirname(target), { recursive: true });
  const result = runHook(write({ file_path: target, content: lines(900) }));
  assert.equal(result.status, 2);
  assert.match(result.stderr, /backend service limit 200/);
});

test('an over-limit backend service in a sibling checkout is refused', (t) => {
  const root = tempTree(t);
  const target = path.join(root, 'BrightPath-edge/backend/src/x.service.ts');
  mkdirSync(path.dirname(target), { recursive: true });
  const result = runHook(write({ file_path: target, content: lines(900) }));
  assert.equal(result.status, 2);
  assert.match(result.stderr, /backend service limit 200/);
});

test('an over-limit @Controller in a nonstandard filename is refused', (t) => {
  const root = tempTree(t);
  const target = path.join(root, 'backend/src/events/events.gateway.ts');
  mkdirSync(path.dirname(target), { recursive: true });
  const content = `@Controller('events')\n${lines(151)}`;
  const result = runHook(write({ file_path: target, content }));
  assert.equal(result.status, 2);
  assert.match(result.stderr, /backend controller limit 150/);
});

test('controller-shaped prose does not manufacture a capped route owner', (t) => {
  const root = tempTree(t);
  const target = path.join(root, 'backend/src/events/notes.gateway.ts');
  mkdirSync(path.dirname(target), { recursive: true });
  const content = `const prose = "@Controller('fake')";\n// @Controller('also-fake')\n${lines(300)}`;
  const result = runHook(write({ file_path: target, content }));
  assert.equal(result.status, 0, result.stderr);
});

test('an over-limit Flutter lib file is refused', (t) => {
  const root = tempTree(t);
  const target = path.join(root, 'apps/flutter/lib/features/big_screen.dart');
  mkdirSync(path.dirname(target), { recursive: true });
  const result = runHook(write({ file_path: target, content: lines(201) }));
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Flutter lib limit 200/);
});

test('CSS, ARB, and former handwritten exemptions are capped', (t) => {
  const root = tempTree(t);
  const cases = [
    ['apps/portal/src/index.css', 301, /portal file limit 300/],
    ['apps/portal/src/lib/rbac/roles.ts', 301, /portal file limit 300/],
    ['apps/flutter/lib/l10n/app_en.arb', 201, /Flutter lib limit 200/],
  ];
  for (const [relativePath, count, message] of cases) {
    const target = path.join(root, relativePath);
    mkdirSync(path.dirname(target), { recursive: true });
    const result = runHook(write({ file_path: target, content: lines(count) }));
    assert.equal(result.status, 2, `${relativePath} bypassed the cap`);
    assert.match(result.stderr, message);
  }
});

test('an under-limit write is admitted on every covered surface', (t) => {
  const root = tempTree(t);
  const cases = [
    ['backend/src/finance/fees.service.ts', 199],
    ['backend/src/finance/fees.controller.ts', 149],
    ['backend/src/events/events.gateway.ts', 149],
    ['apps/portal/src/pages/Small.tsx', 299],
    ['apps/flutter/lib/features/small_screen.dart', 199],
  ];
  for (const [relativePath, count] of cases) {
    const target = path.join(root, relativePath);
    mkdirSync(path.dirname(target), { recursive: true });
    const content = relativePath.endsWith('.gateway.ts')
      ? `@Controller('events')\n${lines(count - 1)}`
      : lines(count);
    const result = runHook(write({ file_path: target, content }));
    assert.equal(result.status, 0, `${relativePath} was refused at ${count} lines: ${result.stderr}`);
  }
});

test('exempt paths are admitted over the limit', (t) => {
  const root = tempTree(t);
  const exempt = [
    'backend/src/finance/fees.service.spec.ts',
    'backend/src/finance/types.ts',
    'apps/portal/src/integrations/supabase/types.ts',
    'apps/portal/src/tests/huge-fixture.ts',
    'apps/flutter/lib/models/thing.g.dart',
    'apps/flutter/lib/l10n/app_localizations_en.dart',
    'packages/shared/src/anything.ts',
  ];
  for (const relativePath of exempt) {
    const target = path.join(root, relativePath);
    mkdirSync(path.dirname(target), { recursive: true });
    const result = runHook(write({ file_path: target, content: lines(2000) }));
    assert.equal(result.status, 0, `${relativePath} was refused: ${result.stderr}`);
  }
});

test('an edit that grows an already-over-limit file is refused', (t) => {
  const root = tempTree(t);
  const target = seed(root, 'backend/src/finance/fees.service.ts', 260);
  const result = runHook({
    tool_name: 'Edit',
    tool_input: { file_path: target, old_string: 'const x = 1;', new_string: 'const x = 1;\nconst y = 2;' },
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /already 260 lines/);
});

test('an edit that shrinks an over-limit file is admitted', (t) => {
  const root = tempTree(t);
  const target = seed(root, 'backend/src/finance/fees.service.ts', 260);
  const result = runHook({
    tool_name: 'Edit',
    tool_input: { file_path: target, old_string: 'const x = 1;\nconst x = 1;', new_string: 'const x = 1;' },
  });
  assert.equal(result.status, 0, result.stderr);
});

test('an edit that pushes an under-limit file over the cap is refused', (t) => {
  const root = tempTree(t);
  const target = seed(root, 'apps/portal/src/pages/Page.tsx', 299);
  const result = runHook({
    tool_name: 'Edit',
    tool_input: {
      file_path: target,
      old_string: 'const x = 1;',
      new_string: 'const x = 1;\nconst y = 2;\nconst z = 3;',
    },
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /would push it to 301/);
});

test('a path under no covered tree is admitted', (t) => {
  const root = tempTree(t);
  const target = path.join(root, 'tooling/generated/enormous.ts');
  mkdirSync(path.dirname(target), { recursive: true });
  const result = runHook(write({ file_path: target, content: lines(5000) }));
  assert.equal(result.status, 0, result.stderr);
});

test('a payload with no file path is admitted', () => {
  assert.equal(runHook({ tool_name: 'Write', tool_input: {} }).status, 0);
});
