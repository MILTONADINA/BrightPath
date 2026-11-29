// Masterpiece scorecard row A5 (INV-VERIFY-070): backend mutation score over the
// allowlisted modules. The gate (scripts/check-mutation-score.mjs), not Stryker,
// decides pass/fail, so `break` is null. The file list is not written here: the
// gate computes it (allowlist ∩ diff against the merge base) and passes it in
// BP_MUTATE as a JSON array, so an empty or absent list is a configuration error
// rather than a silent "mutate everything".
import { writeFileSync } from 'node:fs';

const raw = process.env.BP_MUTATE;
if (!raw) {
  throw new Error('BP_MUTATE is required: run scripts/check-mutation-score.mjs');
}
const mutate = JSON.parse(raw);
if (!Array.isArray(mutate) || mutate.length === 0) {
  throw new Error('BP_MUTATE must be a non-empty JSON array of backend-relative files');
}
// The whole backend program (~8k source files) exhausts a 6 GB heap in the TypeScript
// checker, so type-check only the mutated files plus what they import. The file is
// generated here and removed by scripts/check-mutation-score.mjs after the run.
writeFileSync(
  'tsconfig.mutation.generated.json',
  JSON.stringify({
    extends: './tsconfig.json',
    compilerOptions: { incremental: false },
    include: mutate,
    exclude: [],
  }),
);
const specs = JSON.parse(process.env.BP_SPECS ?? '[]');
if (!Array.isArray(specs) || specs.length === 0) {
  throw new Error('BP_SPECS must be a non-empty JSON array: the whole backend suite is never run for a mutation score');
}
// Only the allowlisted specs run, in the dry run and for every mutant.
const escape = (f) => f.replaceAll('.', '\\.'); // paths hold only letters, digits, - . /
const testRegex = [`(${specs.map(escape).join('|')})$`];
const concurrency = Number(process.env.BP_MUTATION_CONCURRENCY ?? '2');

/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  // pnpm does not hoist the sibling plugins next to core: name them so they resolve from backend/.
  plugins: ['@stryker-mutator/jest-runner', '@stryker-mutator/typescript-checker'],
  testRunner: 'jest',
  jest: { enableFindRelatedTests: false, config: { testRegex } },
  checkers: ['typescript'],
  tsconfigFile: 'tsconfig.mutation.generated.json',
  coverageAnalysis: 'perTest',
  mutate,
  reporters: ['json', 'clear-text'],
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
  clearTextReporter: { allowEmojis: false, logTests: false, maxTestsToLog: 0 },
  thresholds: { high: 80, low: 60, break: null },
  incremental: false,
  concurrency,
  // A loaded host runs ~15 jobs at once: generous fixed and relative timeouts.
  timeoutMS: 60000,
  timeoutFactor: 3,
  dryRunTimeoutMinutes: 15,
  tempDirName: 'reports/stryker-tmp',
  cleanTempDir: true,
  ignorePatterns: ['dist', 'coverage', 'reports', 'generated', '*.txt'],
};
