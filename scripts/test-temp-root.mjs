// INV-VERIFY-173: register ownership before fixture setup can throw.
import assert from 'node:assert/strict';
import { mkdtempSync as createTemp, existsSync, rmSync } from 'node:fs';
import { mkdtemp as createTempAsync } from 'node:fs/promises';
import { after } from 'node:test';

function own(root) {
  after(() => {
    rmSync(root, { recursive: true, force: true });
    assert.equal(existsSync(root), false, `temporary fixture survived cleanup: ${root}`);
  });
  return root;
}

export function mkdtempSync(...args) {
  return own(createTemp(...args));
}

export async function mkdtemp(...args) {
  return own(await createTempAsync(...args));
}
