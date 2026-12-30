// SEC-072 / INV-SEC-234: TypeScript-only wrappers erase to whole-env reads.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { findWholeEnvAccesses } from './portal-env-projection-canary.mjs';

const require = createRequire(new URL('../apps/portal/package.json', import.meta.url));
const ts = require('typescript');

for (const [label, expression] of [
  ['type assertion', '(import.meta as ImportMeta).env'],
  ['non-null expression', 'import.meta!.env'],
  ['satisfies expression', '(import.meta satisfies ImportMeta).env'],
  ['angle-bracket assertion', '(<ImportMeta>import.meta).env'],
  ['nested erased wrappers', '((import.meta! as ImportMeta) satisfies ImportMeta).env'],
  ['computed access behind erased wrappers', '(import.meta as ImportMeta)["env"]'],
]) {
  test(`B76 patrol: the source guard refuses a whole env read behind a ${label}`, () => {
    const source = `export const environment = ${expression};`;
    const emitted = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext },
      reportDiagnostics: true,
    });
    assert.deepEqual(emitted.diagnostics, []);
    // Positive control: real TS erasure leaves the exact unsafe operation the
    // existing checker already rejects. This is a source-guard proof, not a
    // claim that the separate production bundle canary has been bypassed.
    assert.deepEqual(findWholeEnvAccesses(emitted.outputText), [1]);
    const findings = findWholeEnvAccesses(source);
    console.log(`B76_ENV_PROBE wrapper=${label} source_findings=${findings.length} emitted_findings=1`);
    assert.deepEqual(findings, [1]);
  });
}

test('erased wrappers preserve statically named property reads and ignore text', () => {
  assert.deepEqual(findWholeEnvAccesses(`
    const mode = ((import.meta! as ImportMeta) satisfies ImportMeta).env.MODE;
    // (import.meta as ImportMeta).env
    const text = "import.meta!.env";
  `), []);
});
