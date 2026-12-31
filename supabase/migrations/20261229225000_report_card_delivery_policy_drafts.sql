-- J169 / A2; feature 31 FR-045. The server-held draft that names who prepared a
-- delivery policy. New table only: nothing stored is moved, rewritten or deleted.
-- Forward recovery: additive. To withdraw the feature, stop its writers and keep
-- the table: saved drafts are history and are not dropped. A defect is corrected
-- by a later migration, never by editing this one.
BEGIN;
CREATE TABLE public.report_card_delivery_policy_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  intent_digest text NOT NULL CHECK (length(intent_digest) = 64),
  channels text[] NOT NULL CHECK (cardinality(channels) > 0 AND array_position(channels, NULL) IS NULL),
  recipient_relationships text[] NOT NULL CHECK (cardinality(recipient_relationships) > 0 AND array_position(recipient_relationships, NULL) IS NULL),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz,
  prepared_by uuid NOT NULL,
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  evidence text NOT NULL CHECK (btrim(evidence) <> ''),
  provenance text NOT NULL CHECK (btrim(provenance) <> ''),
  prepared_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT report_card_delivery_draft_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id),
  CONSTRAINT report_card_delivery_draft_window_ck CHECK (effective_to IS NULL OR effective_to > effective_from),
  CONSTRAINT report_card_delivery_draft_intent_key UNIQUE (tenant_id, organization_id, intent_id)
);
ALTER TABLE public.report_card_delivery_policy_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.report_card_delivery_policy_drafts FROM anon, authenticated;
CREATE POLICY report_card_delivery_draft_deny_direct ON public.report_card_delivery_policy_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
GRANT SELECT, INSERT ON public.report_card_delivery_policy_drafts TO service_role;
CREATE TRIGGER report_card_delivery_draft_append_only
  BEFORE UPDATE OR DELETE ON public.report_card_delivery_policy_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_record_boundary_append_only_guard();
CREATE TRIGGER report_card_delivery_draft_no_truncate
  BEFORE TRUNCATE ON public.report_card_delivery_policy_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_record_boundary_append_only_guard();
COMMIT;
