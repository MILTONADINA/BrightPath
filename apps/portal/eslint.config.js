import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import jsxA11y from "eslint-plugin-jsx-a11y";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "dist",
      "dev-dist",
      "e2e/**",
      "scripts/**/*.mjs",
      "*.ts",
      "src/integrations/supabase/**",
    ]
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
      "jsx-a11y": jsxA11y,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-empty-object-type": "warn",
      "no-console": ["error", { allow: ["warn", "error"] }],
      "jsx-a11y/control-has-associated-label": "error",
      "max-lines": ["error", { "max": 300, "skipBlankLines": true, "skipComments": true }],
    },
  },
  {
    files: [
      "src/types/database.types.ts",
      "src/integrations/supabase/types.ts",
      "src/lib/rbac/roles.ts",
      "src/lib/rbac-constants.ts",
      "src/lib/i18n-error-messages.ts",
      "src/lib/constants/countries.ts",
      "src/types/database.ts",
      "src/types/common.ts",
      "src/types/models/index.ts",
      "src/lib/docs/swagger.ts",
      "src/lib/features/featureRegistry.ts",
      "src/lib/features/planMatrix.ts",
      "src/lib/error-messages.ts",
      "src/lib/templates/csv-templates.ts",
    ],
    rules: {
      "max-lines": "off",
    },
  },
  {
    files: ["**/contexts/**/*.tsx", "**/context/**/*.tsx"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
  {
    files: ["**/*.test.{ts,tsx}", "**/*.spec.{ts,tsx}", "**/tests/**/*.{ts,tsx}"],
    rules: {
      "no-console": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": "off",
      "jsx-a11y/control-has-associated-label": "off",
      "max-lines": "off",
      // Tests legitimately need dynamic requires (mocking), ts-ignore in rare
      // cases, and loose Function types for mock stubs.
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/ban-ts-comment": "off",
      "@typescript-eslint/no-unsafe-function-type": "off",
    },
  },
  {
    files: ["*.config.{ts,js}", "**/*.config.{ts,js}"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
      "no-console": "off",
    },
  },
  {
    files: ["scripts/**/*.{ts,js,mjs}"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
    },
    rules: {
      "no-console": "off",
    },
  },
  {
    files: ["src/main.tsx"],
    rules: {
      "no-console": "off",
    },
  },
  {
    files: ["src/lib/monitoring.ts", "src/lib/production-logger.ts"],
    rules: {
      "no-console": "off",
    },
  },
);
