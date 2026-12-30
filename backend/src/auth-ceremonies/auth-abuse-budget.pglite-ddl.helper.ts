/**
 * The auth_abuse_budgets DDL that the PGlite proof replays. It is a verbatim
 * copy of supabase/migrations/20261110124434_05_auth_ceremonies.sql (the table
 * and its expiry index). The gate-83 contract
 * scripts/cross-repo-contracts/auth-ceremonies--auth-abuse-budget.ddl.test.mjs
 * asserts that the committed migration still contains this text, because a
 * backend jest spec may not read supabase/ (INV-VERIFY-097).
 */
export const AUTH_ABUSE_BUDGET_DDL = `CREATE TABLE IF NOT EXISTS public.auth_abuse_budgets (
  budget_key   text        NOT NULL CHECK (length(budget_key) BETWEEN 16 AND 128),
  scope        text        NOT NULL CHECK (length(scope) BETWEEN 1 AND 64),
  window_start timestamptz NOT NULL,
  expires_at   timestamptz NOT NULL,
  count        integer     NOT NULL DEFAULT 1 CHECK (count >= 1),
  PRIMARY KEY (budget_key, window_start)
);
CREATE INDEX IF NOT EXISTS auth_abuse_budgets_expiry
  ON public.auth_abuse_budgets (expires_at);`;
