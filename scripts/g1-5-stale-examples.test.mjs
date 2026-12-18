// Spec clause: INV-VERIFY-175. Exercises docs/release/g1_5_stale_examples_check.py:
// the real docs tree has no unmarked stale client-access / role-authority example,
// and in a disposable docs tree a planted unmarked example is refused while a
// marked one (within 15 lines below the marker) and the documented exclusions pass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = join(root, 'docs/release/g1_5_stale_examples_check.py');
const MARK = '> SUPERSEDED (preflight G1.5): historical example, do not copy.';
const STALE = "const { data } = await supabase.from('students').select('*');";
const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1', LC_ALL: 'C' };

const run = (cwd) => spawnSync('python3', ['-B', CHECK], { cwd, env, encoding: 'utf8' });
const lastLine = (out) => out.trim().split('\n').pop();

function docsTree(t, files) {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), 'bp-g15-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

const lines = (n) => Array.from({ length: n }, (_, i) => `filler line ${i + 1}`);

test('the real docs tree has no unmarked stale example', () => {
  const out = run(root);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.equal(lastLine(out.stdout), 'G1.5 unmarked stale examples: 0');
});

test('an unmarked stale example in an editable doc is refused with its location', (t) => {
  const dir = docsTree(t, { 'docs/guides/portal.md': ['# Portal guide', ...lines(20), STALE, ''].join('\n') });
  const out = run(dir);
  assert.equal(out.status, 1);
  assert.match(out.stdout, /^docs\/guides\/portal\.md:22: /m);
  assert.equal(lastLine(out.stdout), 'G1.5 unmarked stale examples: 1');
});

test('a marker covers only the 15 lines below it', (t) => {
  const near = ['# Guide', ...lines(16), MARK, ...lines(14), STALE, ''].join('\n');
  const far = ['# Guide', ...lines(16), MARK, ...lines(15), STALE, ''].join('\n');
  assert.equal(run(docsTree(t, { 'docs/guides/near.md': near })).status, 0);
  const out = run(docsTree(t, { 'docs/guides/far.md': far }));
  assert.equal(out.status, 1);
  assert.equal(lastLine(out.stdout), 'G1.5 unmarked stale examples: 1');
});

test('the documented exclusions (bound/canonical folders, historical banner) pass', (t) => {
  const dir = docsTree(t, {
    'docs/architecture/notes.md': ['# Notes', ...lines(20), STALE, ''].join('\n'),
    'docs/guides/old.md': ['# Historical guide (retired)', ...lines(20), STALE, ''].join('\n'),
  });
  const out = run(dir);
  assert.equal(out.status, 0, out.stdout);
  assert.equal(lastLine(out.stdout), 'G1.5 unmarked stale examples: 0');
});

// Every pattern alternative is refused on its own, so dropping one from PAT fails here.
const STALE_KINDS = {
  'supabase.from': "await supabase.from('fees').select('*');",
  'supabase.rpc': "await supabase.rpc('approve_grade', { id });",
  'supabase.channel': "supabase.channel('messages').on('postgres_changes', cb);",
  'supabase.storage': "supabase.storage('docs').upload(path, file);",
  'supabase.functions.invoke': "await supabase.functions.invoke('send-sms', { body });",
  'tenant header': 'The service reads tenant_id from header X-Tenant-Id.',
  'role authority': 'Protect the route with RolesGuard + @Roles(ADMIN).',
  'retired data path': 'Pages fetch data with hooks + `@/lib/api` directly.',
  'students literal': 'const q = client.from("students").select();',
};

for (const [kind, example] of Object.entries(STALE_KINDS)) {
  test(`an unmarked ${kind} example is refused`, (t) => {
    const out = run(docsTree(t, { 'docs/guides/g.md': ['# Guide', example, ''].join('\n') }));
    assert.equal(out.status, 1, out.stdout);
    assert.equal(lastLine(out.stdout), 'G1.5 unmarked stale examples: 1');
  });
}

test('agent, native and backend Markdown outside docs/ is scanned', (t) => {
  const dir = docsTree(t, {
    'AGENTS.md': ['# Agents', STALE, ''].join('\n'),
    '.claude/agents/worker.md': ['# Worker', STALE, ''].join('\n'),
    'apps/flutter/README.md': ['# Native', STALE, ''].join('\n'),
    'backend/docs/api.md': ['# API', STALE, ''].join('\n'),
  });
  const out = run(dir);
  assert.equal(out.status, 1, out.stdout);
  for (const path of ['AGENTS.md:2', '.claude/agents/worker.md:2', 'apps/flutter/README.md:2', 'backend/docs/api.md:2']) {
    assert.match(out.stdout, new RegExp(`^${path.replace(/\./g, '\\.')}: `, 'm'));
  }
  assert.equal(lastLine(out.stdout), 'G1.5 unmarked stale examples: 4');
});

test('vendored and nested-worktree Markdown is not scanned', (t) => {
  const dir = docsTree(t, {
    'node_modules/pkg/README.md': ['# Pkg', STALE, ''].join('\n'),
    '.claude/worktrees/agent-x/AGENTS.md': ['# Copy', STALE, ''].join('\n'),
  });
  const out = run(dir);
  assert.equal(out.status, 0, out.stdout);
  assert.equal(lastLine(out.stdout), 'G1.5 unmarked stale examples: 0');
});

test('inside a git work tree, ignored Markdown (tool clones, caches) does not decide the result', (t) => {
  const dir = docsTree(t, {
    '.gitignore': 'tool-clones/\n',
    'tool-clones/vendor/README.md': ['# Vendored', STALE, ''].join('\n'),
    'notes/tracked.md': ['# Notes', 'nothing stale here', ''].join('\n'),
  });
  const git = (...args) => spawnSync('git', args, { cwd: dir, env, encoding: 'utf8' });
  assert.equal(git('init', '-q').status, 0);
  assert.equal(git('add', '.gitignore', 'notes/tracked.md').status, 0);
  const clean = run(dir);
  assert.equal(clean.status, 0, clean.stdout);
  assert.equal(lastLine(clean.stdout), 'G1.5 unmarked stale examples: 0');
  // An untracked, non-ignored file still counts.
  writeFileSync(join(dir, 'notes/new.md'), ['# New', STALE, ''].join('\n'));
  const dirty = run(dir);
  assert.equal(dirty.status, 1, dirty.stdout);
  assert.match(dirty.stdout, /^notes\/new\.md:2: /m);
  assert.equal(lastLine(dirty.stdout), 'G1.5 unmarked stale examples: 1');
});
