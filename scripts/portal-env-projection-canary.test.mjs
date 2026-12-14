import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import './portal-env-projection-patrol-b76.test.mjs';
import { CANARY_NAME, checkCanaryOutput, findWholeEnvAccesses, sweepEnvAccesses } from './portal-env-projection-canary.mjs';

function artifact(run) {
  const directory = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'bp-sec072-test-'));
  try {
    mkdirSync(join(directory, 'nested'));
    for (let index = 0; index < 5; index++) writeFileSync(join(directory, 'nested', `${index}.js`), 'export const enabled = true;');
    return run(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

const canary = 'test-canary-0001-0001';

test('property-only reads do not admit unrelated builder variables', () => {
  assert.deepEqual(findWholeEnvAccesses('const env = { MODE: import.meta.env.MODE, flag: import.meta.env.VITE_FF_PAYROLL_PORTAL };'), []);
  assert.deepEqual(findWholeEnvAccesses('// import.meta.env\nconst note = "import.meta.env";'), []);
});

test('whole-object aliases, defaults, destructuring, spreading, enumeration and computed reads are refused', () => {
  for (const source of [
    'const env = import.meta.env;',
    'function mode(env = import.meta.env) { return env; }',
    'const { VITE_FLAG } = import.meta.env;',
    'const env = { ...import.meta.env };',
    'Object.keys(import.meta.env); Object.entries(import.meta.env);',
    'readEnv(import.meta.env);',
    'const flag = import.meta.env[name];',
    'const flag = import.meta["env"].VITE_FLAG;',
    'const flag = import.meta.env?.VITE_FLAG;',
    'const env = (import.meta).env;',
    'const flag = import.meta?.env.VITE_FLAG;',
  ]) assert.ok(findWholeEnvAccesses(source).length > 0, source);
});

test('a parser failure cannot report a clean source sweep', () => {
  assert.throws(() => findWholeEnvAccesses('const = ;'), /cannot parse/);
  artifact((directory) => {
    assert.throws(() => sweepEnvAccesses(directory), /ENOENT/);
    mkdirSync(join(directory, 'apps', 'portal', 'src'), { recursive: true });
    assert.throws(() => sweepEnvAccesses(directory), /undersized source root apps\/portal\/src/);
  });
});

test('every artifact is checked for both canary value and name, including nested binary output', () => artifact((directory) => {
  writeFileSync(join(directory, 'nested', 'payload.bin'), Buffer.from(`\0${canary}\0`));
  assert.equal(checkCanaryOutput(directory, 'build complete', canary).pass, false);
  writeFileSync(join(directory, 'nested', 'payload.bin'), CANARY_NAME);
  assert.equal(checkCanaryOutput(directory, 'build complete', canary).pass, false);
}));

test('a clean build artifact passes but an empty log and a leaking log do not', () => artifact((directory) => {
  assert.equal(checkCanaryOutput(directory, 'build complete', canary).pass, true);
  assert.equal(checkCanaryOutput(directory, '', canary).pass, false);
  assert.equal(checkCanaryOutput(directory, `build: ${canary}`, canary).pass, false);
  assert.equal(checkCanaryOutput(directory, CANARY_NAME, canary).pass, false);
}));

test('a missing or undersized artifact cannot pass', () => artifact((directory) => {
  assert.equal(checkCanaryOutput(join(directory, 'missing'), 'build complete', canary).pass, false);
  mkdirSync(join(directory, 'empty'));
  assert.equal(checkCanaryOutput(join(directory, 'empty'), 'build complete', canary).pass, false);
}));

test('portal and shared production sources never materialize the environment object', () => {
  const result = sweepEnvAccesses();
  assert.ok(result.files >= 2000, 'source population unexpectedly small');
  assert.deepEqual(result.findings, []);
});
