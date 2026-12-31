// Diagnostic module coverage, one named spec per Jest invocation (no folder suites).
// Run before and after with the identical selector; artifacts stay under TMPDIR.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const root = process.cwd();
const require = createRequire(join(root, 'backend/package.json'));
const coverageRequire = createRequire(require.resolve('jest'));
const { createCoverageMap } = coverageRequire('istanbul-lib-coverage');
const dir = process.argv[2];
if (!dir || !resolve(dir).startsWith(resolve(process.env.TMPDIR) + '/')) throw new Error('coverage directory must be under TMPDIR');
mkdirSync(dir, { recursive: true });
function walk(path) {
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? walk(join(path, entry.name)) : [join(path, entry.name)]);
}
const files = walk('backend/src/disciplinary').filter((p) => /\.(spec\.ts|repo-contract\.test\.ts)$/.test(p) && !p.endsWith('.integration.spec.ts')).sort();
const fast = process.argv.includes('--fast');
const resume = process.argv.includes('--resume');
const limit = Number(process.argv.find((v) => v.startsWith('--limit='))?.split('=')[1] ?? Infinity);
// A cache may only resume against the exact full backend input set. Never reuse
// the results of a passing spec after changing its transitive production inputs.
const inputs = [...walk('backend/src').filter((p) => /\.(ts|js|json)$/.test(p)), 'backend/prisma/schema.prisma', 'backend/package.json', 'pnpm-lock.yaml'].sort();
const hash = createHash('sha256');
for (const file of inputs) hash.update(file).update(readFileSync(file));
const signature = JSON.stringify({ source: hash.digest('hex'), fast, files });
const signatureFile = join(dir, 'source-signature.json');
if (existsSync(signatureFile) && readFileSync(signatureFile, 'utf8') !== signature) throw new Error('source changed: use a fresh coverage directory');
if (resume && !existsSync(signatureFile)) throw new Error('unbound cache: use a fresh coverage directory');
writeFileSync(signatureFile, signature);
const merged = createCoverageMap({});
let executed = 0;
let completed = 0;
let failed = 0;
for (const [index, file] of files.entries()) {
  const out = join(dir, String(index));
  const log = join(dir, `${index}.log`);
  if (resume && existsSync(log) && (fast || existsSync(join(out, 'coverage-final.json'))) && readFileSync(log, 'utf8').includes('Test Suites: 1 passed, 1 total') && readFileSync(log, 'utf8').includes(file.replace('backend/', ''))) {
    if (!fast) merged.merge(JSON.parse(readFileSync(join(out, 'coverage-final.json'), 'utf8')));
    completed++;
    console.log(`CONDUCT SPEC PASS (resumed unchanged inputs) ${file}`);
    continue;
  }
  if (executed >= limit) break;
  executed++;
  completed++;
  const args = ['-n', '10', 'pnpm', '--filter', 'backend', 'exec', 'jest', file.replace('backend/', ''), '--maxWorkers=2', '--coverage', `--coverageDirectory=${out}`, '--coverageReporters=json', '--coverageReporters=text-summary', '--collectCoverageFrom=disciplinary/**/*.ts', '--collectCoverageFrom=!**/*.spec.ts', '--collectCoverageFrom=!**/*.spec-helper.ts', '--collectCoverageFrom=!**/*.d.ts', '--collectCoverageFrom=!**/*.repo-contract.test.ts', '--coverageThreshold={}'];
  if (fast) args.splice(args.indexOf('--coverage'));
  if (file.endsWith('.repo-contract.test.ts')) args.push('--testRegex=.*\\.repo-contract\\.test\\.ts$');
  const result = spawnSync('nice', args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, env: { ...process.env, NODE_PATH: join(root, 'node_modules/.pnpm/tslib@2.8.1/node_modules') } });
  writeFileSync(join(dir, `${index}.log`), `${result.stdout ?? ''}\n${result.stderr ?? ''}`);
  if (result.status !== 0) { failed++; console.log(`CONDUCT SPEC FAIL ${file}: ${join(dir, `${index}.log`)}`); }
  else console.log(`CONDUCT SPEC PASS ${file}`);
  if (!fast) merged.merge(JSON.parse(readFileSync(join(out, 'coverage-final.json'), 'utf8')));
}
if (!fast) writeFileSync(join(dir, 'coverage-final.json'), JSON.stringify(merged.toJSON()));
const summary = merged.getCoverageSummary().toJSON();
writeFileSync(join(dir, 'summary.json'), JSON.stringify({ files, failed, summary }, null, 2));
if (completed !== files.length) console.log(`CONDUCT PARTIAL completed=${completed}/${files.length} failed=${failed}; resume unchanged inputs`);
else if (fast) console.log(`CONDUCT TESTS specs=${files.length} failed=${failed}`);
else console.log(`CONDUCT COVERAGE statements=${summary.statements.pct}% lines=${summary.lines.pct}% functions=${summary.functions.pct}% branches=${summary.branches.pct}% specs=${files.length} failed=${failed}`);
process.exitCode = failed ? 1 : 0;
