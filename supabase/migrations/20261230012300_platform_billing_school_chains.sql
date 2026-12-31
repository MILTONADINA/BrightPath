-- Feature 93 PBR-3: each school of a tenant is billed on its own period under
-- the tenant's one subscription. Constraints on the practice-runtime billing
-- tables only. No row is changed and no runtime is admitted. Each replacement
-- is wider than the constraint it replaces, so every existing row satisfies it.
-- All tenant data here is school (leaf organization) scoped.
-- Forward recovery: the narrower constraints can be restored only while no
-- subscription holds the accounts of two schools.
BEGIN;

ALTER TABLE public.platform_billing_accounts
  DROP CONSTRAINT platform_billing_accounts_pkey;
ALTER TABLE public.platform_billing_accounts
  ADD CONSTRAINT platform_billing_accounts_pkey PRIMARY KEY (subscription_id, school_id);

ALTER TABLE public.platform_billing_periods
  DROP CONSTRAINT platform_billing_periods_subscription_id_starts_at_key;
ALTER TABLE public.platform_billing_periods
  ADD CONSTRAINT platform_billing_periods_school_start
    UNIQUE (subscription_id, school_id, starts_at);

ALTER TABLE public.platform_billing_periods
  DROP CONSTRAINT platform_billing_periods_no_overlap;
ALTER TABLE public.platform_billing_periods
  ADD CONSTRAINT platform_billing_periods_no_overlap
    EXCLUDE USING gist (subscription_id WITH =, school_id WITH =, tstzrange(starts_at, ends_at) WITH &&);

COMMIT;
