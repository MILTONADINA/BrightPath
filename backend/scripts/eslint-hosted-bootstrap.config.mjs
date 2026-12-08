import js from '@eslint/js';
import globals from 'globals';

// The hosted delivery tools are plain Node modules, outside the backend's TS
// project. Keep recommended JS rules without weakening the typed source config.
export default [
  {
    files: ['**/*.mjs', '**/*.cjs', '**/*.js'],
    ...js.configs.recommended,
    languageOptions: { globals: globals.node },
  },
];
