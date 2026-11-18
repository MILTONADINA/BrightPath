// Repository-level contract proofs (INV-VERIFY-010). These tests read files
// that live outside backend/ (supabase/, docs/, apps/ ...), so they cannot run
// under the canonical backend-only Docker mount. Gate [84] of
// scripts/ci-local-gates.sh runs them on the host, where a missing file throws.
// They are excluded from the canonical run (testRegex there is *.spec.ts) and
// from coverage (collectCoverageFrom excludes *.test.ts).
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.repo-contract\\.test\\.ts$',
  transform: {
    '^.+.(t|j)s$': [
      'ts-jest',
      {
        tsconfig: {
          removeComments: false,
          importHelpers: true,
          emitDecoratorMetadata: true,
        },
      },
    ],
  },
  collectCoverage: false,
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/../test/support/api-replay-env.setup.ts'],
};
