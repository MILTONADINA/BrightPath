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
      // The locked @hookform/resolvers 4.x zodResolver detects a validation
      // failure only by Zod 3's `error.errors`; under the installed Zod 4 it
      // rethrows the ZodError, handleSubmit rejects and no <FormMessage />
      // renders. Use the Zod 4 adapter instead.
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@hookform/resolvers/zod",
              message:
                "zodResolver from @hookform/resolvers/zod does not recognise Zod 4 errors (forms show no validation messages). Use zodFormResolver from '@/lib/forms/zodFormResolver'.",
            },
          ],
        },
      ],
      // SECURITY (audit F-036): a VITE_-prefixed env var is compiled verbatim
      // into the public client bundle, so any *_KEY / *_SECRET / *_TOKEN read
      // from import.meta.env is an extractable, abusable provider credential.
      // Public-by-design values are exempt: anything containing PUBLIC (e.g.
      // VITE_VAPID_PUBLIC_KEY), Supabase publishable/anon keys, the reCAPTCHA
      // site key (VITE_RECAPTCHA_SITE_PUBLIC_KEY; its secret lives server-side)
      // and the client storage-encryption key. PostHog is not read at all
      // (LB-26 Option A), so it has no exemption. Everything else (SendGrid,
      // Resend, Africa's Talking, Infobip, Stripe secret, etc.) must be held by
      // the backend and reached through a backend endpoint instead.
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "MemberExpression[object.property.name='env'][property.name=/^VITE_(?!.*(PUBLIC|PUBLISHABLE|ANON|STORAGE_ENCRYPTION))\\w*(KEY|SECRET|TOKEN)/]",
          message:
            "Provider secrets (VITE_*KEY/SECRET/TOKEN) must NOT be read in the client bundle — they are compiled into public JS and are extractable (audit F-036). Move the credential to the backend and call a backend endpoint. Public values (VITE_*PUBLIC*, Supabase publishable/anon, storage-encryption) are exempt.",
        },
      ],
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
  // INV-TRUTH-027 / gate [59]: promises in portal production code must be
  // awaited, returned, handled or explicitly voided (a reason comment is advisory). Type-aware,
  // so it runs only on production src (tests are excluded). Types resolve
  // through tsconfig.eslint.json: tsconfig.app.json's options over the same
  // production files this block lints. projectService reached
  // tsconfig.app.json, whose program also holds every portal test file, and
  // that program exhausted Node's default ~4 GB heap under the zero-warning
  // lint command web CI runs (which sets no heap): gate [15b] died of OOM.
  // The narrower program reports the identical finding set.
  // Existing debt is held by scripts/portal-floating-promises-ratchet.mjs
  // against apps/portal/.floating-promises-baseline.json (shrink-only).
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/**/*.test.{ts,tsx}",
      "src/**/*.spec.{ts,tsx}",
      "src/**/tests/**",
      "src/**/__tests__/**",
      "src/integrations/supabase/**",
    ],
    languageOptions: {
      parserOptions: {
        project: "./tsconfig.eslint.json",
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-floating-promises": ["error", { ignoreVoid: true }],
      // Full strength: an async JSX handler's unhandled rejection is the same silent UI failure as a floating promise.
      "@typescript-eslint/no-misused-promises": "error",
    },
  },
);
