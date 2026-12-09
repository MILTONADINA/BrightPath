// Execute the unmodified helper and complete gate [71], not the full CI mirror.
// This is local section evidence, never a Docker image rebuild/release receipt.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';

const root = new URL('../', import.meta.url);
const gates = readFileSync(new URL('scripts/ci-local-gates.sh', root), 'utf8');
const helperStart = gates.indexOf('node_test_floor() {');
const helperEnd = gates.indexOf('\n}\n', helperStart) + 3;
const start = gates.indexOf('hr; echo "[71] ');
const end = gates.indexOf('hr; echo "[72] ', start);
assert.ok(helperStart > 0 && helperEnd > helperStart && start > helperEnd && end > start);
const result = spawnSync(
  'bash',
  [
    '-c',
    `set -uo pipefail\nfail=0\nhr(){ printf '%s\\n' '------------------------------------------------------------'; }\n${gates.slice(helperStart, helperEnd)}\n${gates.slice(start, end)}\nprintf 'GATE71_EXIT=%s\\n' "$fail"\nexit "$fail"`,
  ],
  { cwd: root, stdio: 'inherit' }
);
assert.ifError(result.error);
process.exitCode = result.status ?? 1;
