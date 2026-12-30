// Offline, in-memory source mutations: no production/test file is rewritten.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const testFile = 'deploy/selfhost/tests/custodian-run.test.mjs';
const mutations = [
  ['argv', 'custodian-run.mjs', "'deploy/selfhost/practice/rehearsal.mjs', pinned.run, action]",
    "'deploy/selfhost/practice/rehearsal.mjs', pinned.run, action, account.PASSWORD]", 'argv excludes'],
  ['files', 'custodian-run.mjs', "    await t.ready();",
    "    (await import('node:fs')).writeFileSync('custodian-forbidden-write', account.PASSWORD); await t.ready();", 'filesystem write instrumentation'],
  ['output', 'custodian-run.mjs', '      if (driver.status !== 0) refused();',
    '      t.out(driver.stdout); if (driver.status !== 0) refused();', 'stdout and stderr never'],
  ['refusal', 'custodian-stack.mjs', '    if (!r.ok) refuse();', '', 'missing or refused step'],
  ['scope', 'custodian-run.mjs', 'cwd: pinned.cwd, env: childEnv',
    'cwd: pinned.run, env: childEnv', 'runner scope matches'],
  ['order', 'custodian-stack.mjs', "  await api(`/factors/${factor.id}/verify`, { challenge_id: challenge.id, code: code(TOTP_KEY, t.now()) }, session.access_token);",
    '', 'account factor verification grant binding'],
  ['env', 'custodian-run.mjs', 'cwd: pinned.cwd, env: childEnv',
    'cwd: pinned.cwd, env: { ...env, ...childEnv }', 'account factor verification grant binding'],
  ['binding', 'custodian-stack.mjs', 'FACTOR_REF: binding, TOTP_KEY', 'FACTOR_REF: SUBJECT, TOTP_KEY',
    'account factor verification grant binding'],
  ['action', 'custodian-run.mjs', '    if (!requested.length || requested.some(a => !actions.includes(a))) refused();',
    '', 'invalid action and unavailable'],
  ['evidence', 'custodian-run.mjs', "      for (const line of evidenceLines(driver.stdout, names.map(n => account[n]))) t.out(line);",
    "      for (const line of String(driver.stdout).split('\\n')) t.out(line);", 'driver evidence forwards only'],
  ['once', 'custodian-run.mjs', "const once = (source, before, after) => (source.split(before).length === 2 ? source.replace(before, after) : refused());",
    "const once = (source, before, after) => source.replace(before, after);", 'rewrite refuses when a target'],
  ['code', 'custodian-run.mjs', "const codeField = code => (code.length <= 64 && errorCode.test(code) ? code : 'withheld');",
    'const codeField = code => code;', 'withholds a code field'],
];
let failed = false;
for (const [id, file, before, after, title] of mutations) {
  const loader = `import {registerHooks} from 'node:module';
const target=${JSON.stringify(file)},before=${JSON.stringify(before)},after=${JSON.stringify(after)};
registerHooks({load(url,ctx,next){const r=next(url,ctx);if(url.endsWith('/practice/'+target)){
 const s=String(r.source);if(s.split(before).length!==2)throw new Error('MUTATION_TARGET_NOT_UNIQUE');
 return {...r,source:s.replace(before,after)};}return r;}});`;
  const result = spawnSync(process.execPath, ['--import', `data:text/javascript;base64,${Buffer.from(loader).toString('base64')}`,
    '--test', '--test-concurrency=1', `--test-name-pattern=${title}`, testFile], { encoding: 'utf8' });
  // Never forward raw child diagnostics, which may contain mutated credentials.
  const output = `${result.stdout}${result.stderr}`;
  const failCount = /(?:ℹ |# )fail (\d+)/.exec(output)?.[1];
  const targetFailed = output.split('\n').some(line => line.includes(title) && (line.includes('✖') || line.startsWith('not ok')));
  const expected = result.status === 1 && failCount === '1' && targetFailed;
  console.log(`MUTATION ${id} guard=removed expected_exit=1 actual_exit=${result.status} fail=${failCount ?? 'unknown'} target=${title} result=${expected ? 'EXPECTED_FAILURE' : 'INVALID'}`);
  if (!expected) failed = true;
}
const restored = spawnSync(process.execPath, ['--test', '--test-concurrency=1', testFile], { encoding: 'utf8' });
const passing = /(?:ℹ |# )pass (\d+)/.exec(restored.stdout)?.[1];
const failing = /(?:ℹ |# )fail (\d+)/.exec(restored.stdout)?.[1];
console.log(`RESTORED custodian-run exit=${restored.status} pass=${passing ?? 'unknown'} fail=${failing ?? 'unknown'}`);
// Every declared test must pass; gate [71]'s floor separately stops the declared set from shrinking.
const declared = String((readFileSync(testFile, 'utf8').match(/^test\(/gm) ?? []).length);
if (restored.status !== 0 || passing !== declared || failing !== '0') failed = true;
process.exitCode = failed ? 1 : 0;
