import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as custodian from '../practice/custodian-stack.mjs';

const require = createRequire(new URL('../../../backend/package.json', import.meta.url));
require('ts-node').register({ project: new URL('../../../backend/tsconfig.json', import.meta.url).pathname, transpileOnly: true });
const { PasswordPolicy } = require('./src/auth/password-policy.ts');

// Exercise the actual call sites, not a duplicate of the backend's policy or
// a proposed replacement generator. Assertions never include generated values.
function generator(file, declaration, entropy = randomBytes) {
  const source = readFileSync(new URL(file, import.meta.url), 'utf8');
  const expression = new RegExp(`const ${declaration} = (.+);`).exec(source)?.[1];
  assert.ok(expression, 'password generation call site must remain covered');
  return () => Function('randomBytes', 'entropy', 'generatePracticePassword', `return ${expression};`)(
    entropy, entropy, custodian.generatePracticePassword,
  );
}

test('practice setup/bootstrap generators produce 2048 distinct backend-policy-compliant passwords each', () => {
  for (const [file, declaration] of [
    ['../practice/rehearsal.mjs', 'password'],
    ['../practice/custodian-stack.mjs', 'PASSWORD'],
  ]) {
    const generate = generator(file, declaration);
    const values = new Set();
    for (let i = 0; i < 2048; i += 1) {
      const candidate = generate();
      assert.ok(PasswordPolicy.validate(candidate).valid, `backend password policy refused ${declaration} candidate`);
      values.add(candidate);
    }
    assert.equal(values.size, 2048, 'generation must not return a fixed password');
  }
});

test('custodian generation guarantees every policy class even when entropy encodes only one class', () => {
  for (const byte of [0, 255]) {
    const generate = generator('../practice/custodian-stack.mjs', 'PASSWORD', n => Buffer.alloc(n, byte));
    assert.ok(PasswordPolicy.validate(generate()).valid, 'policy classes must not depend on random luck');
  }
});
