-- J169 / A1-A4; feature 31 FR-031. New immutable policy versions only.
-- No stored record is moved, rewritten or deleted. No retention period is chosen.
-- Forward recovery: additive. To withdraw the feature, stop its writers and keep
-- the table: published versions are history and are not dropped. A defect is
-- corrected by a later migration, never by editing this one.
BEGIN;
CREATE TABLE public.report_card_delivery_policy_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  version_no integer NOT NULL CHECK (version_no > 0),
  intent_id uuid NOT NULL,
  intent_digest text NOT NULL CHECK (length(intent_digest) = 64),
  channels text[] NOT NULL CHECK (cardinality(channels) > 0 AND array_position(channels, NULL) IS NULL),
  recipient_relationships text[] NOT NULL CHECK (cardinality(recipient_relationships) > 0 AND array_position(recipient_relationships, NULL) IS NULL),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz,
  prepared_by uuid NOT NULL,
  published_by uuid NOT NULL,
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  evidence text NOT NULL CHECK (btrim(evidence) <> ''),
  provenance text NOT NULL CHECK (btrim(provenance) <> ''),
  published_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT report_card_delivery_policy_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id),
  CONSTRAINT report_card_delivery_policy_window_ck CHECK (effective_to IS NULL OR effective_to > effective_from),
  CONSTRAINT report_card_delivery_policy_independent_ck CHECK (prepared_by <> published_by),
  CONSTRAINT report_card_delivery_policy_version_key UNIQUE (tenant_id, organization_id, version_no),
  CONSTRAINT report_card_delivery_policy_intent_key UNIQUE (tenant_id, organization_id, intent_id)
);
ALTER TABLE public.report_card_delivery_policy_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.report_card_delivery_policy_versions FROM anon, authenticated;
CREATE POLICY report_card_delivery_policy_deny_direct ON public.report_card_delivery_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
GRANT SELECT, INSERT ON public.report_card_delivery_policy_versions TO service_role;
CREATE TRIGGER report_card_delivery_policy_append_only
  BEFORE UPDATE OR DELETE ON public.report_card_delivery_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_record_boundary_append_only_guard();
CREATE TRIGGER report_card_delivery_policy_no_truncate
  BEFORE TRUNCATE ON public.report_card_delivery_policy_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_record_boundary_append_only_guard();
COMMIT;
