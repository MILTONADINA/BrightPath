-- Slice C4: durable issuance budgets.
-- Scope classes:
--   system_email_budgets SYSTEM_IDENTITY_EMAIL owner: identity platform; keyed recipient ceiling per window
--
-- ESE "Abuse, storage and operations" requires a durable, atomic issuance
-- budget: one unit per new issuance, keyed by purpose and the HMAC recipient
-- identifier so no clear mailbox is stored. The counter row is the window's
-- charge; the ceiling itself stays an owner decision in configuration, so the
-- charge statement is the only place a unit is spent.
--
-- Restore path: restore system_email_budgets with the three slice-A tables
-- (system_email_issuances, system_email_effects, system_email_audit), preserving
-- issuance uniqueness, effect IDs, provider references, append-only audit and
-- the charged counters. Never reset a window's charges to reopen an exhausted
-- ceiling.

CREATE TABLE public.system_email_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_class text NOT NULL DEFAULT 'SYSTEM_IDENTITY_EMAIL' CHECK (scope_class = 'SYSTEM_IDENTITY_EMAIL'),
  purpose public.system_email_purpose NOT NULL,
  recipient_key text NOT NULL CHECK (recipient_key ~ '^[0-9a-f]{64}$'),
  window_start timestamptz NOT NULL,
  charged integer NOT NULL DEFAULT 0 CHECK (charged >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT system_email_budgets_window_key UNIQUE (purpose, recipient_key, window_start)
);

ALTER TABLE public.system_email_budgets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.system_email_budgets FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.system_email_budgets FROM service_role;
GRANT SELECT, INSERT, UPDATE ON public.system_email_budgets TO service_role;
CREATE POLICY system_email_budgets_service ON public.system_email_budgets FOR ALL TO service_role USING (true) WITH CHECK (true);
