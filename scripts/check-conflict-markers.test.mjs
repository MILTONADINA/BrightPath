import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
