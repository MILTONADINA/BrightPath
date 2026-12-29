import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { DESTINATION, INPUTS, REPO, vendorInputs } from './vendor-backend-jest-inputs.mjs';

test('the committed backend mount inputs match every canonical source', () => {
  assert.equal(vendorInputs(), 'PASS: 24 backend Jest inputs match their canonical sources');
});

test('verbatim refresh rejects stale, missing-copy and missing-source inputs', () => {
  const root = mkdtempSync(join(REPO, 'scripts/.vendor-mount-test-'));
  try {
    for (const input of INPUTS) {
      const source = join(root, input);
      mkdirSync(dirname(source), { recursive: true });
      writeFileSync(source, `fixture for ${input}\n`);
    }
    assert.equal(vendorInputs(root, false), 'PASS: 24 backend Jest inputs vendored verbatim');
    assert.equal(vendorInputs(root), 'PASS: 24 backend Jest inputs match their canonical sources');
    for (const input of INPUTS) {
      const target = join(root, DESTINATION, input);
      const original = readFileSync(target);
      writeFileSync(target, 'stale bytes');
      assert.throws(() => vendorInputs(root), /stale vendored input/);
      vendorInputs(root, false);
      assert.deepEqual(readFileSync(target), original);
      unlinkSync(target);
      assert.throws(() => vendorInputs(root), /ENOENT/);
      vendorInputs(root, false);
    }
    unlinkSync(join(root, INPUTS[0]));
    assert.throws(() => vendorInputs(root), /ENOENT/);
    assert.throws(() => vendorInputs(root, false), /ENOENT/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
