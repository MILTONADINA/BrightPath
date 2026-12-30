// Bounded shared API checks: every Jest invocation names exactly one spec.
import { spawnSync } from 'node:child_process';
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
const root = process.cwd();
const dir = process.argv[2];
if (!dir || !resolve(dir).startsWith(resolve(process.env.TMPDIR) + '/')) throw new Error('evidence directory must be under TMPDIR');
mkdirSync(dir, { recursive: true });
const files = readdirSync('backend/src/release-catalogue').filter((f) => f.endsWith('.spec.ts')).sort();
if (!files.length) throw new Error('empty release-catalogue selector');
const results = [];
for (const [index, file] of files.entries()) {
  const args = ['-n', '10', 'pnpm', '--filter', 'backend', 'exec', 'jest', `src/release-catalogue/${file}`, '--maxWorkers=2'];
  const result = spawnSync('nice', args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, NODE_PATH: join(root, 'node_modules/.pnpm/tslib@2.8.1/node_modules') } });
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
  writeFileSync(join(dir, `${index}.log`), output);
  const lines = output.split('\n').filter((line) => /^(Test Suites:|Tests:)/.test(line));
  results.push({ command: ['nice', ...args].join(' '), exit_code: result.status, lines });
  console.log(`${result.status === 0 ? 'PASS' : 'FAIL'} ${file}: ${lines.join('; ')}`);
}
writeFileSync(join(dir, 'results.json'), JSON.stringify(results, null, 2));
const failed = results.filter((r) => r.exit_code !== 0).length;
console.log(`CONDUCT SHARED RELEASE CHECKS specs=${files.length} failed=${failed}`);
process.exitCode = failed ? 1 : 0;
