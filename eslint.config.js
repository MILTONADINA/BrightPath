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
      ".next/**", // Auto-generated Next.js files
      "backend/dist/**",
      "backend/generated/**",
      "e2e/**",
      "scripts/**/*.mjs", // ES module scripts - utility files
      "*.ts", // Root-level utility scripts like verify-data.ts
      // Parser has issues with these test files (false positives)
      "src/tests/hooks/useEntitlements.test.ts",
      "src/tests/hooks/useFees.test.ts",
      "src/tests/hooks/useStudents.test.ts",
      "supabase/**",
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
      "@typescript-eslint/no-unused-vars": "off",
      // NOTE: any types disabled for now - can be incrementally addressed
      // Many legacy patterns and third-party integrations require any types
      "@typescript-eslint/no-explicit-any": "off",
      "no-console": ["error", { allow: ["warn", "error"] }],
      "jsx-a11y/control-has-associated-label": "error",
    },
  },
  // Override for context files - React context pattern exports both Provider and hooks
  // This is a standard React pattern, not suppression. Context files conventionally
  // export the Provider component alongside useContext hooks (e.g., useMyContext).
  {
    files: ["**/contexts/**/*.tsx", "**/context/**/*.tsx"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
  // Override for test files - allow more flexibility
  {
    files: ["**/*.test.{ts,tsx}", "**/*.spec.{ts,tsx}", "**/tests/**/*.{ts,tsx}"],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      "no-console": "off", // Allow console in tests for debugging
      "@typescript-eslint/ban-ts-comment": "warn", // Downgrade to warning
      "jsx-a11y/control-has-associated-label": "off", // Tests may intentionally create violations
      "@typescript-eslint/no-empty-interface": "off", // Allow empty interfaces in test mocks
    },
  },
  // Note: Supabase Edge Functions configuration removed (supabase/ directory removed)
  // Override for config files
  {
    files: ["*.config.{ts,js}", "**/*.config.{ts,js}"],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      "@typescript-eslint/no-require-imports": "off", // Config files often use require
      "no-console": "off", // Allow console in config files
    },
  },
  // Override for scripts directory - allow console statements
  {
    files: ["scripts/**/*.{ts,js,mjs}"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
    },
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      "no-console": "off", // Scripts need console output
    },
  },
  // Override for main entry point - allow console for initialization
  {
    files: ["src/main.tsx"],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      "no-console": "off", // Main entry point may need console for initialization
    },
  },
);
