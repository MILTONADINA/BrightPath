// INV-AUTHZ-151: executable mutation evidence, never signing or live state.
// Reads only this backend surface's implementation. Mutants live in scratch;
// the actual CLI transaction is exercised against a full migration-chain DB.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const cli = readFileSync(new URL('./bootstrap-hosted-operator.mjs', import.meta.url), 'utf8');
const helper = readFileSync(new URL('./bootstrap-hosted-factor.mjs', import.meta.url), 'utf8');
const fixture = new URL('../../scripts/lib/hosted-operator-fixture.mjs', import.meta.url).href;
const dir = mkdtempSync(join(tmpdir(), 'bp-job-p7-mutants-'));
try {
const subject = '11111111-1111-4111-8111-111111111111';
const cases = [
  ['same-user', "WHERE user_id = $1::uuid AND factor_type", "WHERE $1::uuid IS NOT NULL AND factor_type",
    "UPDATE auth.mfa_factors SET user_id='22222222-2222-4222-8222-222222222222'",
    'another user owns the factor'],
  ['verified', " AND status = 'verified'", '',
    "UPDATE auth.mfa_factors SET status='unverified'", 'unverified provider factor'],
  ['TOTP', " AND factor_type = 'totp'", '',
    "UPDATE auth.mfa_factors SET factor_type='phone'", 'non-TOTP provider factor'],
  ['unambiguous', 'factors.rows.length !== 1', 'factors.rows.length === 0',
    `INSERT INTO auth.mfa_factors (id,user_id,factor_type,status)
      VALUES ('44444444-4444-4444-8444-444444444444','${subject}','totp','verified')`,
    'ambiguous verified TOTP factors'],
  ['named-factor', ' || factors.rows[0].id !== factorId', '',
    "UPDATE auth.mfa_factors SET id='44444444-4444-4444-8444-444444444444'",
    'named id does not match verified factor'],
  ['factor-required', null, null, 'DELETE FROM auth.mfa_factors', 'no provider factor'],
];
assert.equal(cases.length, 6, 'INV-AUTHZ-151 mutation corpus floor');
for (const [name, from, to, sql, description] of cases) {
  const helperFile = join(dir, `factor-${name}.mjs`);
  const cliFile = join(dir, `cli-${name}.mjs`);
  const testFile = join(dir, `proof-${name}.test.mjs`);
  if (from !== null) assert.equal(helper.split(from).length, 2, `unique mutation ${name}`);
  writeFileSync(helperFile, from === null ? helper : helper.replace(from, to));
  const original = 'const providerFactorId = await verifiedBootstrapFactor(db, input);';
  assert.ok(cli.includes(original));
  writeFileSync(cliFile, cli.replace("'./bootstrap-hosted-factor.mjs'", JSON.stringify(helperFile))
    .replace(original, from === null ? 'const providerFactorId = input.factorId;' : original));
  const title = `P7 refusal: ${description} writes ZERO rows`;
  writeFileSync(testFile, `import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture, assertEmpty } from ${JSON.stringify(fixture)};
import { runHostedBootstrap } from ${JSON.stringify(pathToFileURL(cliFile).href)};
test(${JSON.stringify(title)}, async () => {
  const f = await fixture({ bootstrap: runHostedBootstrap });
  try {
    await f.db.exec(${JSON.stringify(sql)});
    assert.equal(await f.run(), 1);
    assert.deepEqual(f.err, ['HOSTED_BOOTSTRAP_REFUSED']);
    assert.deepEqual(f.out, []);
    await assertEmpty(f);
  } finally { await f.db.close(); }
});
`);
  const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=2', testFile],
    { encoding: 'utf8', timeout: 120000 });
  const output = result.stdout + result.stderr;
  assert.equal(result.status, 1, output);
  assert.ok(output.includes(`not ok 1 - ${title}`), output);
  assert.ok(output.includes('ERR_ASSERTION'), output);
  console.log(`EXPECTED FAIL mutation=${name}: not ok 1 - ${title}`);
}
console.log(`P7 mutation battery: ${cases.length}/${cases.length} admission-condition mutants killed; production sources untouched`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
