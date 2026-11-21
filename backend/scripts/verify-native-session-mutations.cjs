// Runtime-only mutations of real production lines, each followed by an unmodified run.
// --runInBand keeps the test process single so the source read, the mutation and
// the "was it exercised" exit check all happen in that one process.
const { spawnSync } = require('node:child_process');
const { resolve } = require('node:path');
const mutations = require('../src/auth/native-session-mutations.cjs');
const cwd = resolve(__dirname, '..');
const preload = resolve(__dirname, '../src/auth/native-session-mutations.cjs');
const args = [
  require.resolve('jest/bin/jest'),
  '--runTestsByPath',
  'src/auth/native-session.spec.ts',
  '--runInBand',
];
for (const name of mutations) {
  for (const mutant of [name, null]) {
    const env = { ...process.env };
    delete env.F10_MUTATION;
    if (mutant) env.F10_MUTATION = mutant;
    env.NODE_OPTIONS = [env.NODE_OPTIONS, `--require ${preload}`]
      .filter(Boolean)
      .join(' ');
    const run = spawnSync(process.execPath, args, { cwd, env, encoding: 'utf8', timeout: 180000 });
    const output = run.stdout + run.stderr;
    const counts = output.match(/^Tests:.*$/m)?.[0];
    if (run.error || !counts || run.status !== (mutant ? 1 : 0) ||
        /Mutation target drift|Mutation was not exercised/.test(output)) {
      process.stderr.write(output);
      throw run.error ?? new Error(`Unexpected ${mutant ?? 'restored'} outcome`);
    }
    process.stdout.write(`${mutant ? 'MUTATION' : 'RESTORED'} ${name} exit=${run.status} ${counts}\n`);
  }
}
process.stdout.write(`Mutation proof: ${mutations.length} expected failing runs; ${mutations.length} restored passing runs\n`);
