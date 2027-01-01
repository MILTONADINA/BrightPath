-- J203 / BM-345 (feature 57 FR-032, addition): a school's retention rule is
-- an append-only set of versions; each version states a period in whole days
-- and a lawful basis with a short reason. The create lane reads the live rule
-- in the same transaction it writes the kept report and stores its version.
-- Additive only: no default rule is inserted and nothing is backfilled.
--
-- Review declarations (gate 73): see scripts/migration-review-declarations.json.
-- Restore path: additive; drop the trigger, the table and the column.

CREATE TABLE IF NOT EXISTS public.sync_retention_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations,
  version integer NOT NULL CHECK (version >= 1),
  period_days integer NOT NULL CHECK (period_days BETWEEN 1 AND 30),
  lawful_basis varchar(40) NOT NULL CHECK (btrim(lawful_basis) <> '' AND lawful_basis IN ('LEGAL_OBLIGATION', 'LEGITIMATE_INTEREST', 'CONSENT', 'PUBLIC_INTEREST')),
  basis_reason varchar(300) NOT NULL CHECK (btrim(basis_reason) <> ''),
  state varchar(16) NOT NULL CHECK (state IN ('draft', 'live', 'ended')),
  drafted_by uuid,
  approved_by uuid,
  approved_at timestamptz,
  valid_from timestamptz,
  valid_to timestamptz,
  terminated_by uuid,
  terminate_reason varchar(300),
  intent_id varchar(128),
  request_digest varchar(64),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sync_retention_rules_two_person CHECK (drafted_by IS NULL OR approved_by IS NULL OR approved_by <> drafted_by),
  CONSTRAINT sync_retention_rules_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT sync_retention_rules_version_key UNIQUE (tenant_id, organization_id, version)
);

CREATE INDEX IF NOT EXISTS idx_sync_retention_rules_school ON public.sync_retention_rules (tenant_id, organization_id, state);

ALTER TABLE public.sync_retained_reports ADD COLUMN IF NOT EXISTS retention_rule_version integer;

CREATE OR REPLACE FUNCTION public.sync_retention_rules_guard() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.version IS DISTINCT FROM OLD.version
     OR NEW.period_days IS DISTINCT FROM OLD.period_days
     OR NEW.lawful_basis IS DISTINCT FROM OLD.lawful_basis
     OR NEW.basis_reason IS DISTINCT FROM OLD.basis_reason
     OR NEW.drafted_by IS DISTINCT FROM OLD.drafted_by
     OR NEW.intent_id IS DISTINCT FROM OLD.intent_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.state = 'draft'
  THEN
    RAISE EXCEPTION 'retention rule versions are append-only';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_retention_rules_guard ON public.sync_retention_rules;
CREATE TRIGGER sync_retention_rules_guard
  BEFORE UPDATE ON public.sync_retention_rules
  FOR EACH ROW EXECUTE FUNCTION public.sync_retention_rules_guard();

ALTER TABLE public.sync_retention_rules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sync_retention_rules_deny_direct ON public.sync_retention_rules;
CREATE POLICY sync_retention_rules_deny_direct ON public.sync_retention_rules
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

BEGIN;
COMMIT;
