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
      ".next/**",
      "**/.next/**",
      ".claude/**",
      ".loki/**",
      "apps/**",
      "backend/**",
      "e2e/**",
      "scripts/**/*.mjs",
      "*.ts",
      "supabase/**",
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
