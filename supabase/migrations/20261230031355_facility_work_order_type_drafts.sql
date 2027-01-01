-- Feature 33 FR-017: the draft record a second, appointed person publishes into
-- facility_work_order_types. Additive: one new table, append-only. An edit is a
-- new revision of the same (type, base version); no row is changed or imported.
--
-- Restore path: forward recovery. Reversal is a new migration that drops the
-- triggers, then the table. Export the rows first; published type versions stay
-- valid.
BEGIN;

CREATE TABLE IF NOT EXISTS public.facility_work_order_type_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  type_code VARCHAR(40) NOT NULL CHECK (type_code ~ '^[a-z][a-z0-9_]{0,39}$'),
  required_evidence_kinds TEXT[] NOT NULL CHECK (
    cardinality(required_evidence_kinds) BETWEEN 1 AND 30
  ),
  base_version INTEGER NOT NULL CHECK (base_version >= 0),
  revision INTEGER NOT NULL CHECK (revision > 0),
  drafted_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT facility_work_order_type_drafts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT facility_work_order_type_drafts_revision_key
    UNIQUE (tenant_id, organization_id, type_code, base_version, revision)
);
CREATE INDEX IF NOT EXISTS idx_facility_work_order_type_drafts_scope
  ON public.facility_work_order_type_drafts (tenant_id, organization_id, created_at DESC, id DESC);

DROP TRIGGER IF EXISTS facility_work_order_type_drafts_immutable
  ON public.facility_work_order_type_drafts;
CREATE TRIGGER facility_work_order_type_drafts_immutable
  BEFORE UPDATE OR DELETE ON public.facility_work_order_type_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_record_reject_change();
DROP TRIGGER IF EXISTS facility_work_order_type_drafts_no_truncate
  ON public.facility_work_order_type_drafts;
CREATE TRIGGER facility_work_order_type_drafts_no_truncate
  BEFORE TRUNCATE ON public.facility_work_order_type_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_governed_record_reject_change();

ALTER TABLE public.facility_work_order_type_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.facility_work_order_type_drafts FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS facility_work_order_type_drafts_deny_direct ON public.facility_work_order_type_drafts;
CREATE POLICY facility_work_order_type_drafts_deny_direct ON public.facility_work_order_type_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
