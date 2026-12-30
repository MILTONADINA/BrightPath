// INV-VERIFY-221: docs/product/release-profiles/k14-tools/reconcile.py writes pinned receipt inputs
// (the subset reconciliation JSON and MD), so writing must never be its default. Before 2026-12-18 any
// argument list without the literal --check (no flag, --help, a typo such as --chek) wrote both outputs.
// The tool is run from a throwaway copy whose ROOT holds no inputs and no outputs: a refusal must happen
// before anything is read, and nothing may appear.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TOOL = 'docs/product/release-profiles/k14-tools/reconcile.py';
const OUTPUTS = ['json', 'md'].map((x) => `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.${x}`);
const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1' };

function copy(t) {
  const root = mkdtempSync(join(tmpdir(), 'reconcile-cli-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(ROOT, TOOL), join(root, TOOL), { recursive: true });
  return root;
}
const run = (root, args) => spawnSync('python3', [join(root, TOOL), ...args], { cwd: root, env, encoding: 'utf8' });

for (const args of [[], ['--help'], ['-h'], ['--chek'], ['--write', '--check'], ['--check', '--check'], ['check']]) {
  test(`refuses ${JSON.stringify(args)} with exit 2 before reading or writing anything`, (t) => {
    const root = copy(t);
    const out = run(root, args);
    assert.equal(out.status, 2, out.stderr);
    assert.match(out.stderr, /^REFUSING: usage: reconcile\.py --check \| --write \(got: .+\); nothing read or written$/m);
    for (const p of OUTPUTS) assert.equal(existsSync(join(root, p)), false, `${p} was written`);
  });
}

test('--write and --check are accepted by the parser (they proceed to read inputs, absent in the copy)', (t) => {
  const root = copy(t);
  for (const flag of ['--write', '--check']) {
    const out = run(root, [flag]);
    assert.equal(out.status, 1, `${flag}: ${out.stderr}`);
    assert.doesNotMatch(out.stderr, /REFUSING/);
    assert.match(out.stderr, /FileNotFoundError|No such file/);
  }
  for (const p of OUTPUTS) assert.equal(existsSync(join(root, p)), false);
});

test('--check on the real tree never writes: both outputs keep their bytes whatever the verdict', () => {
  const before = OUTPUTS.map((p) => readFileSync(join(ROOT, p)));
  const out = spawnSync('python3', [join(ROOT, TOOL), '--check'], { cwd: ROOT, env, encoding: 'utf8' });
  assert.ok([0, 1].includes(out.status), out.stderr);
  assert.match(out.stdout, /^CHECK (OK|DRIFT)$/m);
  OUTPUTS.forEach((p, i) => assert.ok(readFileSync(join(ROOT, p)).equals(before[i]), `${p} changed`));
});
