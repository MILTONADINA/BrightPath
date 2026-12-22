// J165 module comparison, one spec file per Jest process, two workers maximum.
// Outputs and base source extraction live only in TMPDIR. No git worktree changes.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, symlinkSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
const root = resolve(new URL('../..', import.meta.url).pathname);
const mode = process.argv[2];
assert.ok(['base', 'current'].includes(mode));
const scratch = mkdtempSync(join(process.env.TMPDIR, 'j165-coverage-'));
const require = createRequire(join(root, 'backend/package.json'));
const jestRequire = createRequire(require.resolve('jest'));
const coreRequire = createRequire(jestRequire.resolve('@jest/core'));
const reporterRequire = createRequire(coreRequire.resolve('@jest/reporters'));
const { createCoverageMap } = reporterRequire('istanbul-lib-coverage');
function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  assert.equal(result.status, 0, `${command} ${args.join(' ')}\n${result.stdout}\n${result.stderr}`);
  return result;
}
let target = root;
if (mode === 'base') {
  target = join(scratch, 'base');
  run('mkdir', [target], root);
  const archivePath = join(scratch, 'base.tar');
  const archive = spawnSync('git', ['archive', `--output=${archivePath}`, '63fd42fbbc', 'backend/src', 'backend/test', 'backend/package.json', 'backend/tsconfig.json', 'backend/tsconfig.build.json', 'backend/jest.repo-contract.config.js', 'backend/openapi.json', 'packages/shared/src', 'packages/dart-sdk/lib', 'package.json', 'pnpm-workspace.yaml', 'pnpm-lock.yaml'], { cwd: root });
  assert.equal(archive.status, 0, archive.error?.message ?? String(archive.stderr));
  const unpack = spawnSync('tar', ['-xf', archivePath, '-C', target]);
  assert.equal(unpack.status, 0);
  symlinkSync(join(root, 'node_modules'), join(target, 'node_modules'), 'dir');
  symlinkSync(join(root, 'backend/node_modules'), join(target, 'backend/node_modules'), 'dir');
}
const moduleDir = join(target, 'backend/src/learner-membership');
const files = readdirSync(moduleDir, { recursive: true }).filter((f) => /\.(spec\.ts|repo-contract\.test\.ts)$/.test(f)).sort();
const inventory = mode === 'base'
  ? run('git', ['ls-tree', '-r', '--name-only', '63fd42fbbc', 'backend/src/learner-membership'], root).stdout
  : run('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'backend/src/learner-membership'], root).stdout;
const expectedFiles = inventory.trim().split('\n').filter((f) => /\.(spec\.ts|repo-contract\.test\.ts)$/.test(f)).map((f) => f.replace('backend/src/learner-membership/', '')).sort();
assert.ok(expectedFiles.length > 0 && JSON.stringify(files) === JSON.stringify(expectedFiles), 'exact independent git test inventory must match; no guessed corpus floor');
const merged = createCoverageMap({});
for (const [i, file] of files.entries()) {
  run('python3', [join(process.env.HOME, 'Library/Application Support/BrightPath/tools/workers/mem-guard.py'), '--wait', '600'], root);
  const coverageDir = join(scratch, `case-${i}`);
  const args = ['-n', '10', 'pnpm', '--filter', 'backend', 'exec', 'jest', `src/learner-membership/${file}`, '--maxWorkers=2', '--testRegex=.*\\.(spec\\.ts|repo-contract\\.test\\.ts)$', '--coverage', `--coverageDirectory=${coverageDir}`, '--coverageReporters=json', '--coverageReporters=text-summary', '--collectCoverageFrom=learner-membership/**/*.ts', '--collectCoverageFrom=!**/*.spec.ts', '--collectCoverageFrom=!**/*.spec-helper.ts', '--collectCoverageFrom=!**/*.d.ts', '--coverageThreshold={}'];
  const result = run('nice', args, target);
  writeFileSync(join(scratch, `case-${i}.log`), result.stdout + result.stderr);
  const data = JSON.parse(readFileSync(join(coverageDir, 'coverage-final.json'), 'utf8'));
  for (const [path, coverage] of Object.entries(data)) {
    const normalized = path.replace(target, root);
    merged.addFileCoverage({ ...coverage, path: normalized });
  }
  const testLine = (result.stdout + result.stderr).split('\n').find((line) => line.startsWith('Tests:'));
  console.log(`${mode} ${file}: ${testLine}`);
}
const summary = merged.getCoverageSummary().toJSON();
writeFileSync(join(scratch, 'coverage-final.json'), JSON.stringify(merged.toJSON()));
writeFileSync(join(root, `docs/evidence/module-progression-${mode}-coverage.json`), JSON.stringify({ mode, selector: 'learner-membership/**/*.(spec.ts|repo-contract.test.ts), single file per process', files, summary, artifact: join(scratch, 'coverage-final.json') }, null, 2) + '\n');
console.log(`PASS J165 ${mode} module coverage: statements=${summary.statements.pct}% lines=${summary.lines.pct}% functions=${summary.functions.pct}% branches=${summary.branches.pct}%; ${files.length} single-spec processes`);
console.log(`J165 ${mode} coverage artifact: ${join(scratch, 'coverage-final.json')}`);
