/** Explicit ESLint configuration for the INV-SEC-127 Node.js gate and proofs. */
import { createRequire } from 'node:module';

// Use the dependencies declared by the existing backend lint toolchain.
const require = createRequire(new URL('../backend/package.json', import.meta.url));
const js = require('@eslint/js');
const globals = require('globals');

export default [
  js.configs.recommended,
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.node,
    },
  },
];
