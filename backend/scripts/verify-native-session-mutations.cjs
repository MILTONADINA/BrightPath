// Runtime-only mutations of real production lines, each followed by an unmodified run.
const { spawnSync } = require('node:child_process');
const { resolve } = require('node:path');
const mutations = require('../src/auth/native-session-mutations.cjs');
const cwd = resolve(__dirname, '..');
const args = [require.resolve('jest/bin/jest'), '--runTestsByPath', 'src/auth/native-session.spec.ts', '--maxWorkers=3'];
for (const name of mutations) {
  for (const mutant of [name, null]) {
    const env = { ...process.env };
    delete env.F10_MUTATION;
    if (mutant) env.F10_MUTATION = mutant;
    const run = spawnSync(process.execPath, args, { cwd, env, encoding: 'utf8', timeout: 90000 });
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
