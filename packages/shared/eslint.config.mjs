// The portal's lint rules (max-lines 300, no-floating-promises, no suppressions) over this package's source.
import portal from "../../apps/portal/eslint.config.js";

export default [
  ...portal,
  { ignores: ["dist", "src/api/generated/**"] }, // generated from the backend OpenAPI by the pinned script; never hand-edited
  {
    files: ["src/**/*.ts"],
    ignores: ["src/**/*.spec.ts"],
    languageOptions: { parserOptions: { project: "./tsconfig.json", tsconfigRootDir: import.meta.dirname } },
  },
];
