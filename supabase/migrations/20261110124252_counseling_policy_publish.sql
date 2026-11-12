-- BPA-COUNSELING (features/feature-10-counseling.md FR-003, LB-08): counseling
-- policy publication. A staff member with the draft capability records a draft of
-- the school's counseling policy values; a holder of the publish capability then
-- publishes it. A draft row is immutable. Publishing writes the next
-- counseling_policy_versions row, which is immutable as before, and one draft
-- publishes at most once (unique source_draft_id). Nothing is seeded: until a
-- version is published, every disclosure operation stays refused with
-- COUNSELING.POLICY.ABSENT (LB-08). approved_by_ref names the competent
-- authority's decision and is required for any version that came from a draft.
--
-- Earlier tables and the append-only function come from
-- 20261110151701_counseling_disclosure.sql.
BEGIN;

CREATE TABLE public.counseling_policy_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  lawful_bases TEXT[] NOT NULL,
  separation_of_duty_required BOOLEAN NOT NULL,
  drafted_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT counseling_policy_drafts_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT counseling_policy_drafts_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT counseling_policy_drafts_scope_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT counseling_policy_drafts_intent_key
    UNIQUE (tenant_id, intent_id),
  CONSTRAINT counseling_policy_drafts_bases_check
    CHECK (cardinality(lawful_bases) > 0),
  CONSTRAINT counseling_policy_drafts_digest_check
    CHECK (request_digest ~ '^[0-9a-f]{64}$')
);

CREATE TRIGGER counseling_policy_drafts_append_only
BEFORE UPDATE OR DELETE ON public.counseling_policy_drafts
FOR EACH ROW EXECUTE FUNCTION public.bpa_counseling_reject_change();

ALTER TABLE public.counseling_policy_versions
  ADD COLUMN source_draft_id UUID,
  ADD COLUMN approved_by_ref VARCHAR(120),
  ADD COLUMN publish_intent_id UUID,
  ADD COLUMN publish_digest VARCHAR(64),
  ADD CONSTRAINT counseling_policy_versions_draft_fkey
    FOREIGN KEY (tenant_id, organization_id, source_draft_id)
    REFERENCES public.counseling_policy_drafts (tenant_id, organization_id, id) ON DELETE NO ACTION,
  ADD CONSTRAINT counseling_policy_versions_draft_key
    UNIQUE (tenant_id, source_draft_id),
  ADD CONSTRAINT counseling_policy_versions_publish_intent_key
    UNIQUE (tenant_id, publish_intent_id),
  ADD CONSTRAINT counseling_policy_versions_approval_check
    CHECK (approved_by_ref IS NULL OR btrim(approved_by_ref) <> ''),
  ADD CONSTRAINT counseling_policy_versions_draft_approval_check
    CHECK (source_draft_id IS NULL OR approved_by_ref IS NOT NULL),
  ADD CONSTRAINT counseling_policy_versions_publish_digest_check
    CHECK (publish_digest IS NULL OR publish_digest ~ '^[0-9a-f]{64}$');

ALTER TABLE public.counseling_policy_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.counseling_policy_drafts FROM anon, authenticated;
CREATE POLICY counseling_policy_drafts_deny_direct ON public.counseling_policy_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.counseling_policy_drafts FROM service_role;
GRANT SELECT, INSERT ON TABLE public.counseling_policy_drafts TO service_role;

COMMIT;
