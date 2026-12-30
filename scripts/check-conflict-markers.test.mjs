import assert from 'node:assert/strict';
import { fixtureRestoreProof } from './revert-proof-fixture.mjs';

test('G6.2 conflict disk fixture rejects a marker and restores', (t) => {
  fixtureRestoreProof(t, 'conflict-markers', triple, 'plain text\n',
    (source) => {
      const finding = findConflictMarker(source);
      return finding === null ? [] : [finding];
    });
});
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  findConflictMarker,
  findConflictTriple,
  scanFiles,
  selftest,
  validateAllowlist,
} from './check-conflict-markers.mjs';

const START = '<'.repeat(7) + ' HEAD';
const MID = '='.repeat(7);
const END = '>'.repeat(7) + ' topic';
const triple = [START, 'ours', MID, 'theirs', END, ''].join('\n');

test('inline selftest passes', () => {
  assert.equal(selftest(), 0);
});

test('a full marker triple is found and clean text is not', () => {
  assert.notEqual(findConflictTriple(triple), null);
  assert.equal(findConflictTriple('plain\ntext\n'), null);
});

test('a lone start marker is still a marker', () => {
  assert.notEqual(findConflictMarker(['a', START, 'b'].join('\n')), null);
});

test('a lone separator (setext heading) is not a marker', () => {
  assert.equal(findConflictMarker(['Title', MID, 'body'].join('\n')), null);
});

test('the allowlist rejects an entry without a real reason', () => {
  assert.equal(validateAllowlist([{ path: 'x', reason: 'short' }]).length, 1);
});

test('scanFiles flags a file holding a triple and passes a clean one', () => {
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'conflict-test-'));
  try {
    writeFileSync(join(dir, 'bad.txt'), triple);
    writeFileSync(join(dir, 'ok.txt'), 'nothing here\n');
    const result = scanFiles(dir, ['bad.txt', 'ok.txt'], []);
    assert.deepEqual(result.hits.map((h) => h.file), ['bad.txt']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('scanFiles finds a marker in UTF-16 files, which look binary and which git diff --check skips', () => {
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'conflict-u16-'));
  try {
    const le = Buffer.from(triple, 'utf16le');
    writeFileSync(join(dir, 'le-bom.txt'), Buffer.concat([Buffer.from([0xff, 0xfe]), le]));
    writeFileSync(join(dir, 'be-bom.txt'), Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(le).swap16()]));
    writeFileSync(join(dir, 'le.txt'), le);
    writeFileSync(join(dir, 'clean.txt'), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('nothing here\n', 'utf16le')]));
    const result = scanFiles(dir, ['le-bom.txt', 'be-bom.txt', 'le.txt', 'clean.txt'], []);
    assert.deepEqual(result.hits.map((h) => h.file).sort(), ['be-bom.txt', 'le-bom.txt', 'le.txt']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a marker run followed by a tab is still a marker', () => {
  const tab = ['<'.repeat(7) + '\tHEAD', 'ours', MID, 'theirs', '>'.repeat(7) + '\tx', ''].join('\n');
  assert.notEqual(findConflictTriple(tab), null);
  assert.notEqual(findConflictMarker(['a', '<'.repeat(7) + '\tHEAD', 'b'].join('\n')), null);
  assert.notEqual(findConflictMarker(['a', '>'.repeat(7) + '\tx', 'b'].join('\n')), null);
  assert.equal(findConflictMarker(['<'.repeat(7) + 'x', MID, '>'.repeat(7) + 'x'].join('\n')), null);
});

test('the CLI exits 1 with a CONFLICT and a FAIL line when the tree holds a marker, and exits 0 once it is removed', () => {
  // The scan root is the script's parent directory and the scan has a text-file floor, so run it in a throwaway
  // local clone of this repository (which has HEAD and enough files) with the current script copied in.
  const here = dirname(fileURLToPath(import.meta.url));
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'conflict-cli-'));
  const clone = join(dir, 'clone');
  const run = () => spawnSync('node', [join(clone, 'scripts', 'check-conflict-markers.mjs')], { cwd: clone, encoding: 'utf8', maxBuffer: 1 << 26 });
  try {
    execFileSync('git', ['clone', '-q', '--local', join(here, '..'), clone], { stdio: 'ignore' });
    copyFileSync(join(here, 'check-conflict-markers.mjs'), join(clone, 'scripts', 'check-conflict-markers.mjs'));
    writeFileSync(join(clone, 'planted-marker.txt'), triple);
    const bad = run();
    assert.equal(bad.status, 1, JSON.stringify([bad.stderr, bad.stdout, bad.error?.message]));
    assert.match(bad.stderr, /CONFLICT: planted-marker\.txt:1-5/);
    assert.match(bad.stderr, /FAIL: \d+ merge-conflict marker finding\(s\)\./);
    rmSync(join(clone, 'planted-marker.txt'));
    const clean = run();
    assert.equal(clean.status, 0, clean.stderr);
    assert.match(clean.stdout, /^PASS: no conflict markers/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the CLI also runs the `git diff --check HEAD` layer: a marker added to a tracked file, staged or not, is reported by it', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'conflict-diff-'));
  const clone = join(dir, 'clone');
  const run = () => spawnSync('node', [join(clone, 'scripts', 'check-conflict-markers.mjs')], { cwd: clone, encoding: 'utf8', maxBuffer: 1 << 26 });
  const git = (...args) => execFileSync('git', args, { cwd: clone, stdio: 'ignore' });
  try {
    execFileSync('git', ['clone', '-q', '--local', join(here, '..'), clone], { stdio: 'ignore' });
    copyFileSync(join(here, 'check-conflict-markers.mjs'), join(clone, 'scripts', 'check-conflict-markers.mjs'));
    const tracked = join(clone, 'AGENTS.md');
    const original = readFileSync(tracked, 'utf8');
    for (const staged of [false, true]) {
      writeFileSync(tracked, `${original}\n${triple}`);
      if (staged) git('add', 'AGENTS.md');
      const bad = run();
      assert.equal(bad.status, 1, JSON.stringify([staged, bad.stderr, bad.error?.message]));
      assert.match(bad.stderr, /CONFLICT \(git diff --check\): AGENTS\.md:\d+/, `staged=${staged}`);
      writeFileSync(tracked, original);
      git('add', 'AGENTS.md');
    }
    const clean = run();
    assert.equal(clean.status, 0, clean.stderr);
    assert.doesNotMatch(clean.stderr, /git diff --check/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
