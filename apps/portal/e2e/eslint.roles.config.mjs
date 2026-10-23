import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/**
 * The portal's eslint.config.js ignores `e2e/**` and `*.ts`, so the per-role
 * suite was never linted. This config lints exactly that suite (run through
 * `pnpm run e2e:roles:lint`) with the recommended TypeScript rules; it does not
 * touch the portal's own lint scope.
 */
export default tseslint.config(
  { ignores: ['**/node_modules/**'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.ts'],
  },
);
