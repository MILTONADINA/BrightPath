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
