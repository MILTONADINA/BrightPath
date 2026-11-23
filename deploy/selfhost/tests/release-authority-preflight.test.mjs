// ADR-007 RELEASE-AUTH-AC-012: the read-only production preflight refuses when
// no boot material is installed. It needs the repository tree (deploy/ and
// backend/), so it runs here under gate [71], not in the backend-only jest mount.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PREFLIGHT = fileURLToPath(new URL('../production/release-authority-preflight.mjs', import.meta.url));

test('read-only preflight exits denied without installed material', () => {
  const r = spawnSync(process.execPath, [PREFLIGHT], {
    env: { PATH: process.env.PATH, NODE_ENV: 'production' },
    encoding: 'utf8',
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /RELEASE_AUTHORITY_DENIED:BOOT_POLICY_NOT_INSTALLED/);
  assert.doesNotMatch(r.stderr, /PREFLIGHT_UNAVAILABLE/);
});
