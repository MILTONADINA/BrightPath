import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/**
 * The portal's eslint.config.js ignores `e2e/**` and `*.ts`, so the per-role
 * suite was never linted. This config lints exactly that suite (run through
 * `pnpm run e2e:roles:lint`); it does not touch the portal's own lint scope.
 *
 * Stricter than `recommended`: the strict TypeScript rules, no inline
 * configuration at all (an `eslint-disable` comment is ignored and reported),
 * and no `.only` / `.skip` / `as unknown as` in the suite. Known product bugs
 * are pinned with `test.fail()` (CTO ruling R1), never skipped.
 */
export default tseslint.config(
  { ignores: ['**/node_modules/**'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.strict],
    files: ['**/*.ts'],
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: "MemberExpression[property.name=/^(only|skip|fixme)$/]", message: 'Pin a known bug with test.fail(); never .only/.skip/.fixme.' },
        { selector: "TSAsExpression[expression.typeAnnotation.type='TSUnknownKeyword']", message: 'No `as unknown as`.' },
      ],
    },
  },
);
