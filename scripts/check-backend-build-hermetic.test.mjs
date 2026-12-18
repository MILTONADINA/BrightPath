// INV-VERIFY-138: execute the shipped checker against isolated contexts.
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { checkBackendBuildHermetic, copyBackendContext } from './check-backend-build-hermetic.mjs';

const checker = fileURLToPath(new URL('./check-backend-build-hermetic.mjs', import.meta.url));
const backend = fileURLToPath(new URL('../backend/', import.meta.url));
function fixture(run) {
  const root = mkdtempSync(join(tmpdir(), 'bp-hermetic-test-'));
  const put = (name, text) => {
    const path = join(root, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  };
  put('.dockerignore', readFileSync(join(backend, '.dockerignore'), 'utf8'));
  put(
    'package.json',
    JSON.stringify({ scripts: { build: 'node scripts/a.js && node scripts/b.mjs' } })
  );
  put('package-lock.json', JSON.stringify({ packages: {} }));
  put('scripts/a.js', "require('node:fs');");
  put('scripts/b.mjs', "import 'node:path';");
  try {
    return run({ root, put });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
function invoke(root) {
  const result = spawnSync(process.execPath, [checker, root], { encoding: 'utf8', timeout: 60000 });
  assert.ifError(result.error);
  return result;
}

test('real backend-only context resolves its nonempty build-verifier closure', () => {
  const result = checkBackendBuildHermetic();
  assert.ok(result.copied > 1000);
  assert.equal(result.verifiers, 2);
  assert.ok(result.scripts >= 3);
  assert.ok(result.targets >= 5);
});

test('outside-path mutation of the actual build verifier fails the CLI', () => {
  const root = mkdtempSync(join(tmpdir(), 'bp-hermetic-mutant-'));
  try {
    copyBackendContext(backend, root);
    const path = join(root, 'scripts/verify-build-artifact.js');
    const source = readFileSync(path, 'utf8');
    const mutated = source.replace(
      "resolve(__dirname, 'check-first-release-no-edge.mjs')",
      "resolve(__dirname, '../../scripts/check-first-release-no-edge.mjs')"
    );
    assert.notEqual(mutated, source);
    writeFileSync(path, mutated);
    const result = invoke(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /outside backend context/);
    console.log(`MUTATION: original outside spawn rejected; exit=${result.status}`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('literal import escaping the copied backend is rejected', () =>
  fixture(({ root, put }) => {
    put('scripts/b.mjs', "import '../../outside.mjs';");
    const result = invoke(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /outside backend context/);
  }));

test('an ignored spawn target cannot be rescued by the source checkout', () =>
  fixture(({ root, put }) => {
    put(
      'scripts/a.js',
      "require('node:child_process').spawnSync(process.execPath, [require('node:path').resolve(__dirname, '../dist/guard.mjs')]);"
    );
    put('dist/guard.mjs', 'export const guard = true;');
    const result = invoke(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /missing backend context target/);
  }));

test('createRequire cannot anchor dependency resolution outside backend', () =>
  fixture(({ root, put }) => {
    put(
      'scripts/b.mjs',
      "import { createRequire } from 'node:module'; createRequire(new URL('../../package.json', import.meta.url));"
    );
    const result = invoke(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /outside backend context/);
  }));

test('a package available only in the workspace is not a backend dependency', () =>
  fixture(({ root, put }) => {
    put('scripts/a.js', "require('typescript');");
    const result = invoke(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /undeclared backend dependency: typescript/);
  }));

test('unknown spawned targets and empty verifier lists fail closed', () =>
  fixture(({ root, put }) => {
    put(
      'scripts/a.js',
      "require('node:child_process').spawnSync(process.execPath, [process.env.TARGET]);"
    );
    const unresolved = invoke(root);
    assert.equal(unresolved.status, 1);
    assert.match(unresolved.stderr, /unresolved spawn target/);
    put('package.json', JSON.stringify({ scripts: { build: 'nest build' } }));
    const empty = invoke(root);
    assert.equal(empty.status, 1);
    assert.match(empty.stderr, /underscanned/);
  }));

test('copy honours root and nested exclusions, ordered negation and refuses unsupported rules', () =>
  fixture(({ root, put }) => {
    put('node_modules/probe.txt', 'excluded');
    put('dist/main.js', 'excluded');
    put('nested/.env.fixture', 'synthetic fixture, must never be opened');
    put('nested/fixture.local.json', '{}');
    put('keep.txt', 'included');
    const out = mkdtempSync(join(tmpdir(), 'bp-context-copy-'));
    try {
      assert.ok(copyBackendContext(root, out) > 0);
      for (const path of [
        'node_modules/probe.txt',
        'dist/main.js',
        'nested/.env.fixture',
        'nested/fixture.local.json',
      ])
        assert.equal(existsSync(join(out, path)), false, path);
      assert.equal(readFileSync(join(out, 'keep.txt'), 'utf8'), 'included');
      put('.dockerignore', 'keep.txt\n!keep.txt\ndiscard\n!discard/keep.txt\n');
      put('discard/drop.txt', 'excluded');
      put('discard/keep.txt', 'included descendant');
      // Remove excluded fixture directories from the source without opening them.
      for (const path of ['node_modules', 'dist', 'nested'])
        rmSync(join(root, path), { recursive: true });
      assert.ok(copyBackendContext(root, out) > 0);
      assert.equal(readFileSync(join(out, 'keep.txt'), 'utf8'), 'included');
      assert.equal(readFileSync(join(out, 'discard/keep.txt'), 'utf8'), 'included descendant');
      assert.equal(existsSync(join(out, 'discard/drop.txt')), false);
      put('.dockerignore', '[unsupported]\n');
      assert.throws(() => copyBackendContext(root, out), /unsupported .dockerignore/);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  }));
