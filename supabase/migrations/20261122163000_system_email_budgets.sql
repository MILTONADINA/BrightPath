-- Slice C4: durable issuance budgets and the effect-less denial audit.
-- Scope classes:
--   system_email_budgets SYSTEM_IDENTITY_EMAIL owner: identity platform; keyed recipient ceiling per window
--
-- ESE "Abuse, storage and operations" requires a durable, atomic issuance
-- budget: one unit per new issuance, keyed by purpose and the HMAC recipient
-- identifier so no clear mailbox is stored. Slice A's audit table demanded an
-- existing effect on every row, so a denial before reservation had no truthful
-- row to occupy; DENIED is added as an effect-less event with a closed reason
-- code and the same keyed identifier, and its nullable columns are permitted
-- by CHECK constraint for DENIED only.
--
-- Restore path: restore all four tables together (system_email_issuances,
-- system_email_effects, system_email_audit, system_email_budgets), preserving
-- issuance uniqueness, effect IDs, provider references, append-only audit and
-- the charged counters. Keep RESERVED and unknown effects quarantined until
-- authorized reconciliation; never regenerate effects or reset a window's
-- charges to reopen an exhausted ceiling.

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

-- DENIED may name no issuance and no effect; every other event must name both.
ALTER TABLE public.system_email_audit
  ALTER COLUMN issuance_id DROP NOT NULL,
  ALTER COLUMN effect_id DROP NOT NULL,
  ALTER COLUMN state DROP NOT NULL,
  ADD COLUMN reason_code text,
  ADD COLUMN recipient_key text;
ALTER TABLE public.system_email_audit DROP CONSTRAINT system_email_audit_event_check;
ALTER TABLE public.system_email_audit DROP CONSTRAINT system_email_audit_catalogue_version_check;
ALTER TABLE public.system_email_audit
  ADD CONSTRAINT system_email_audit_event_check
    CHECK (event IN ('RESERVED', 'INITIATED', 'PROVIDER_REFERENCE', 'OUTCOME', 'DENIED')),
  ADD CONSTRAINT system_email_audit_catalogue_version_check
    CHECK (catalogue_version IN ('ESE-slice-A-v1', 'ESE-slice-C4-v1')),
  ADD CONSTRAINT system_email_audit_denial_scope_check
    CHECK (
      (event = 'DENIED' AND issuance_id IS NULL AND effect_id IS NULL AND state IS NULL)
      OR (event <> 'DENIED' AND issuance_id IS NOT NULL AND effect_id IS NOT NULL AND state IS NOT NULL)
    ),
  ADD CONSTRAINT system_email_audit_denial_reason_check
    CHECK (
      (event = 'DENIED' AND reason_code IS NOT NULL)
      OR (event <> 'DENIED' AND reason_code IS NULL)
    ),
  ADD CONSTRAINT system_email_audit_reason_code_check
    CHECK (reason_code IS NULL OR reason_code IN (
      'CONFIGURATION_ABSENT', 'INVALID_CONTEXT', 'RESOLVER_UNAVAILABLE',
      'ADMISSION_UNAVAILABLE', 'RECHECK_MISMATCH', 'BUDGET_EXCEEDED'
    )),
  ADD CONSTRAINT system_email_audit_recipient_key_check
    CHECK (recipient_key IS NULL OR recipient_key ~ '^[0-9a-f]{64}$');
