import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  verifyBuildArtifact,
} = require('../backend/scripts/verify-build-artifact.js');

function fixture({ missingOutput = false, brokenEdge = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'brightpath-build-artifact-'));
  mkdirSync(join(root, 'src'), { recursive: true });
  mkdirSync(join(root, 'dist'), { recursive: true });
  writeFileSync(join(root, 'src', 'main.ts'), "import './worker';\n");
  writeFileSync(
    join(root, 'src', 'worker.ts'),
    'export const worker = true;\n',
  );
  writeFileSync(
    join(root, 'dist', 'main.js'),
    `require('${brokenEdge ? './missing' : './worker'}');\n`,
  );
  if (!missingOutput) {
    writeFileSync(join(root, 'dist', 'worker.js'), 'exports.worker = true;\n');
  }
  return root;
}

test('accepts a complete emitted module graph', () => {
  const result = verifyBuildArtifact({
    backendRoot: fixture(),
    minimumSourceModules: 2,
  });
  assert.equal(result.ok, true, result.errors.join('\n'));
  assert.equal(result.sourceModules, 2);
  assert.equal(result.emittedModules, 2);
});

test('rejects a successful-looking build that omitted a source module', () => {
  const result = verifyBuildArtifact({
    backendRoot: fixture({ missingOutput: true }),
    minimumSourceModules: 2,
  });
  assert.equal(result.ok, false);
  assert.match(
    result.errors.join('\n'),
    /missing emitted module dist\/worker\.js/,
  );
});

test('does not require emitted repository contract tests', () => {
  const backendRoot = fixture();
  mkdirSync(join(backendRoot, 'src', 'staff'), { recursive: true });
  writeFileSync(
    join(backendRoot, 'src', 'staff', 'staff.repo-contract.test.ts'),
    "test('repository contract', () => {});\n",
  );

  const result = verifyBuildArtifact({ backendRoot, minimumSourceModules: 2 });
  assert.equal(result.ok, true, result.errors.join('\n'));
  assert.equal(result.sourceModules, 2);
  assert.equal(result.emittedModules, 2);
});

test('rejects a broken relative edge even when every source output exists', () => {
  const result = verifyBuildArtifact({
    backendRoot: fixture({ brokenEdge: true }),
    minimumSourceModules: 2,
  });
  assert.equal(result.ok, false);
  assert.match(
    result.errors.join('\n'),
    /requires missing local artifact \.\/missing/,
  );
});

test('fails closed when the production source corpus is unexpectedly small', () => {
  const result = verifyBuildArtifact({
    backendRoot: fixture(),
    minimumSourceModules: 3,
  });
  assert.equal(result.ok, false);
  assert.match(
    result.errors.join('\n'),
    /scanned 2 production TypeScript modules/,
  );
});

test('all backend build entry points and the local mirror invoke the verifier', () => {
  const backendPackage = JSON.parse(
    require('node:fs').readFileSync(
      new URL('../backend/package.json', import.meta.url),
      'utf8',
    ),
  );
  const gates = require('node:fs').readFileSync(
    new URL('./ci-local-gates.sh', import.meta.url),
    'utf8',
  );
  // The full backend program exhausts a 4 GB old space (gate [6] exit 134),
  // and backend-deploy.yml exports NODE_OPTIONS=--max-old-space-size=4096 to
  // this step. Node honours the LAST --max-old-space-size, so the build
  // appends its own heap after any inherited NODE_OPTIONS. 6656 MB is the
  // measured peak used heap (5319 MB, max RSS 6.3 GB; see
  // docs/evidence/gate-6-15-memory-20261126.md) plus 25%, inside the 8 GB
  // GitHub-hosted runner and Vercel build machine.
  assert.equal(
    backendPackage.scripts.build,
    'NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=6656" nest build && node scripts/verify-build-artifact.js && node scripts/verify-build-catalogue.js',
  );
  assert.match(backendPackage.scripts['swagger:export'], /^npm run build && /);
  assert.match(gates, /BACKEND_BUILD_OUT=\$\( cd backend && npm run build/);
  // The floor value itself is held equal to the measured count by INV-VERIFY-205
  // (scripts/check-test-floor-consistency.mjs); here only the registration is pinned.
  const floor = gates.match(
    /node_test_floor 'backend build artifact completeness' scripts\/backend-build-artifact\.test\.mjs (\d+)/,
  );
  assert.ok(floor, 'backend build artifact suite is not floored in ci-local-gates.sh');
  const counts = JSON.parse(
    require('node:fs').readFileSync(new URL('./test-counts.generated.json', import.meta.url), 'utf8'),
  );
  assert.equal(Number(floor[1]), counts['scripts/backend-build-artifact.test.mjs'].tests);
});

// Gate [17] compiles decorators with importHelpers, and its BFF subprocess
// deliberately clears NODE_PATH. A transitive/hoisted tslib is not sufficient.
test('backend decorator helpers are a locked direct runtime dependency without ambient resolution', () => {
  const backendPackage = JSON.parse(
    readFileSync(new URL('../backend/package.json', import.meta.url), 'utf8'),
  );
  const backendLock = JSON.parse(
    readFileSync(
      new URL('../backend/package-lock.json', import.meta.url),
      'utf8',
    ),
  );

  assert.equal(
    typeof backendPackage.dependencies.tslib,
    'string',
    'backend must declare tslib directly for importHelpers',
  );
  assert.equal(
    backendLock.packages[''].dependencies.tslib,
    backendPackage.dependencies.tslib,
  );

  const result = spawnSync(
    process.execPath,
    [
      '-e',
      "const assert = require('node:assert/strict'); const tslib = require('tslib'); assert.equal(typeof tslib.__decorate, 'function'); assert.equal(typeof tslib.__metadata, 'function');",
    ],
    {
      cwd: fileURLToPath(new URL('../backend/', import.meta.url)),
      env: {},
      encoding: 'utf8',
    },
  );
  assert.equal(result.status, 0, result.stderr);
});

test('the local test-floor helper is executable before its first invocation', () => {
  const gates = require('node:fs').readFileSync(
    new URL('./ci-local-gates.sh', import.meta.url),
    'utf8',
  );
  const declaration = gates.indexOf('node_test_floor() {');
  const firstInvocation = gates.indexOf("node_test_floor '");

  assert.notEqual(declaration, -1, 'node_test_floor declaration is missing');
  assert.notEqual(firstInvocation, -1, 'node_test_floor is never invoked');
  assert.ok(
    declaration < firstInvocation,
    'node_test_floor must be declared before shell execution reaches a call',
  );
});
