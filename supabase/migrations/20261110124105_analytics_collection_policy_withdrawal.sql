-- BP-BLUEPRINT-0669-001 (feature 63, FR-004): school collection policy for
-- participation indicators, versioned and append-only. LB-07: a school policy
-- value with no signed version has NO default; the collection refuses with a
-- coded error until a version is configured. Withdrawal appends a WITHDRAWN
-- version; the purge of projections is executed by the service in the same
-- transaction (see planWithdrawalPurge).
BEGIN;

CREATE TABLE IF NOT EXISTS public.analytics_collection_policy_versions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  collection_code text NOT NULL CHECK (collection_code IN ('participation.indicators')),
  version_no      integer NOT NULL CHECK (version_no >= 1),
  state           text NOT NULL CHECK (state IN ('ACTIVE', 'WITHDRAWN')),
  policy_ref      text NOT NULL CHECK (btrim(policy_ref) <> ''),
  intent_id       uuid NOT NULL,
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT analytics_collection_policy_versions_version_key
    UNIQUE (tenant_id, organization_id, collection_code, version_no),
  CONSTRAINT analytics_collection_policy_versions_intent_key
    UNIQUE (tenant_id, intent_id),
  CONSTRAINT analytics_collection_policy_versions_id_tenant_key
    UNIQUE (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_analytics_collection_policy_latest
  ON public.analytics_collection_policy_versions
  (tenant_id, organization_id, collection_code, version_no DESC);

-- Append-only: a version is never edited or removed; history is the record.
CREATE OR REPLACE FUNCTION public.analytics_collection_policy_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'collection policy versions are append-only (%)', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS analytics_collection_policy_versions_append_only
  ON public.analytics_collection_policy_versions;
CREATE TRIGGER analytics_collection_policy_versions_append_only
  BEFORE UPDATE OR DELETE ON public.analytics_collection_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.analytics_collection_policy_append_only_guard();

ALTER TABLE public.analytics_collection_policy_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS analytics_collection_policy_versions_deny_direct
  ON public.analytics_collection_policy_versions;
CREATE POLICY analytics_collection_policy_versions_deny_direct
  ON public.analytics_collection_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- BP-BLUEPRINT-0669-001 (FR-001): NO_DATA has no numeric value. The value
-- column is nullable; the completeness block carries the status, so a missing
-- source is never stored as zero (feature 63 edge case).
ALTER TABLE public.participation_indicator_values
  ALTER COLUMN value DROP NOT NULL;

COMMIT;
