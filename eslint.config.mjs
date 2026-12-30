// Root ESLint flat config: lints ONLY the repository's Node scripts.
//
// The gate checkers, generators, seed/fixture/practice drivers and their tests
// under scripts/ and deploy/ ARE the verification and deployment machinery, so
// an undefined name or unreachable branch in one of them is a silent gate
// defect. backend/, apps/* and packages/* keep their own configs (ESLint 9
// resolves the config from the working directory, so `cd backend && eslint`
// and the portal/marketing lint scripts never load this file); every block
// here is limited to scripts/** and deploy/**, so nothing else is linted.
//
// Rules: @eslint/js recommended (no-undef, no-unreachable, no-fallthrough,
// no-constant-condition, no-async-promise-executor, no-unused-vars, ...) plus
// eqeqeq. No stylistic rules. no-floating-promises needs type information and
// is deliberately not imitated here. Gate [15c] of scripts/ci-local-gates.sh runs:
//   pnpm exec eslint scripts deploy --max-warnings=0
import js from '@eslint/js';
import globals from 'globals';

const SCRIPT_FILES = ['scripts/**/*.{js,mjs,cjs}', 'deploy/**/*.{js,mjs,cjs}'];
const COMMONJS_FILES = ['scripts/**/*.cjs', 'deploy/**/*.cjs'];

export default [
  {
    // Third-party bundles vendored byte-for-byte from esm.sh; linting them
    // would mean editing upstream code. Their bytes are pinned by
    // scripts/check-vendored-baseline-freshness.mjs, not by lint.
    ignores: ['**/node_modules/**', 'scripts/vendor/**'],
  },
  {
    ...js.configs.recommended,
    files: SCRIPT_FILES,
  },
  {
    files: SCRIPT_FILES,
    // Inline `eslint-disable` / `global` comments are ignored (and reported):
    // a rule can be narrowed only here, with a written reason.
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
    languageOptions: {
      ecmaVersion: 'latest',
      // The root package (and scripts/loop-graph) is "type": "module", so
      // .js and .mjs are ES modules. nodeBuiltin, not node: in an ES module
      // `require`, `module`, `exports`, `__dirname` and `__filename` do not
      // exist, and using one is a ReferenceError no-undef must report.
      sourceType: 'module',
      globals: { ...globals.nodeBuiltin },
    },
    rules: {
      'no-unused-vars': ['error', { args: 'after-used' }],
      'no-undef': 'error',
      'no-unreachable': 'error',
      'no-fallthrough': 'error',
      'no-constant-condition': 'error',
      'no-async-promise-executor': 'error',
      'require-atomic-updates': 'off',
      'no-await-in-loop': 'off',
      // `x == null` / `x != null` is the deliberate nullish test (null OR
      // undefined) at every site in these scripts; rewriting it to `=== null`
      // would change how undefined is handled (e.g. the PKCE challenge check
      // in deploy/selfhost/provider-edge/server.mjs). Every other loose
      // comparison is an error.
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      // These scripts strip ANSI escapes from tool output, reject control
      // characters in recorded evidence and use NUL as a placeholder byte:
      // a control character in a regular expression is the intended
      // operation here, not an accident.
      'no-control-regex': 'off',
    },
  },
  {
    files: COMMONJS_FILES,
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } },
  },
  {
    // A vitest fixture run with `globals: true` (its vitest.config.mjs) whose
    // declaration lines are pinned by scripts/masterpiece/vitest-proof-reporter.test.mjs,
    // so it cannot import describe/test/expect explicitly.
    files: ['scripts/masterpiece/fixtures/vitest-proof/**/*.mjs'],
    languageOptions: { globals: { ...globals.vitest } },
  },
];
