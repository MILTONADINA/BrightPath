// Spec clause: INV-VERIFY-175. Exercises docs/release/g1_5_stale_examples_check.py:
// the real docs tree has no unmarked stale client-access / role-authority example,
// and in a disposable docs tree a planted unmarked example is refused while a
// marked one (within 15 lines below the marker) and the documented exclusions pass;
// a passing mention of a banner word (not a blockquote declaration) excludes nothing.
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
    'docs/guides/old.md': ['# Old guide', '', '> **HISTORICAL — retired guide, do not copy.**', ...lines(20), STALE, ''].join('\n'),
  });
  const out = run(dir);
  assert.equal(out.status, 0, out.stdout);
  assert.equal(lastLine(out.stdout), 'G1.5 unmarked stale examples: 0');
});

test('a passing mention of a banner word is not a declaration and does not exclude a file', (t) => {
  const mention = [
    '# Data archiving runbook',
    '',
    'Retired rows move to cold storage; superseded and historical copies are archived nightly.',
    ...lines(20),
    STALE,
    '',
  ].join('\n');
  const declared = ['# Data runbook', '', '> **ARCHIVED (2026-01-01):** kept as history only.', ...lines(20), STALE, ''].join('\n');
  const out = run(docsTree(t, { 'docs/runbooks/data.md': mention }));
  assert.equal(out.status, 1, out.stdout);
  assert.match(out.stdout, /^docs\/runbooks\/data\.md:24: /m);
  assert.equal(lastLine(out.stdout), 'G1.5 unmarked stale examples: 1');
  const ok = run(docsTree(t, { 'docs/runbooks/data.md': declared }));
  assert.equal(ok.status, 0, ok.stdout);
  assert.equal(lastLine(ok.stdout), 'G1.5 unmarked stale examples: 0');
});

test('a G1.5 marker in the first 15 lines is not a file banner: its reach stays 15 lines', (t) => {
  const fees = "const { data } = await supabase.from('fees').select('*');";
  const early = ['# Guide', '', MARK, '', STALE, ...lines(41), fees, ''].join('\n');
  const out = run(docsTree(t, { 'docs/guides/early.md': early }));
  assert.equal(out.status, 1, out.stdout);
  assert.match(out.stdout, /^docs\/guides\/early\.md:47: /m);
  assert.equal(lastLine(out.stdout), 'G1.5 unmarked stale examples: 1');
});

test('a blockquote that merely starts with a banner word is not a declaration', (t) => {
  const prose = ['# Records', '', '> Archived records live in cold storage.', ...lines(20), STALE, ''].join('\n');
  const out = run(docsTree(t, { 'docs/runbooks/records.md': prose }));
  assert.equal(out.status, 1, out.stdout);
  assert.match(out.stdout, /^docs\/runbooks\/records\.md:24: /m);
  assert.equal(lastLine(out.stdout), 'G1.5 unmarked stale examples: 1');
});
