-- Feature 66 FR-009.d (P5-42): the retained source of a governed LMS version.
-- A staff member stores a draft; the school's named approver publishes it or
-- returns it with a reason. Additive only: three new append-only tables. No
-- existing row is read, written or imported.
-- Restore path: a later migration drops public.lms_policy_draft_returns,
-- public.lms_policy_draft_entries and public.lms_policy_drafts, after
-- exporting the rows (published versions name their draft in source_ref).
BEGIN;
CREATE TABLE public.lms_policy_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  version_no integer NOT NULL DEFAULT 1 CHECK (version_no = 1),
  family text NOT NULL CHECK (family IN ('lms_external_resource_registry', 'lms_transfer_limits')),
  draft_no integer NOT NULL CHECK (draft_no > 0),
  base_version integer NOT NULL CHECK (base_version >= 0),
  author_id uuid NOT NULL,
  target_state text NOT NULL CHECK (target_state IN ('published', 'withdrawn')),
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  effective_to timestamptz NOT NULL,
  entry_count integer NOT NULL CHECK (entry_count BETWEEN 0 AND 50),
  intent_id text NOT NULL CHECK (btrim(intent_id) <> ''),
  request text NOT NULL CHECK (btrim(request) <> ''),
  operation_id text NOT NULL CHECK (operation_id = 'lms.policy.' || family || '.draft'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_policy_drafts_withdrawn_empty CHECK (target_state = 'published' OR entry_count = 0),
  CONSTRAINT lms_policy_drafts_number_key UNIQUE (tenant_id, organization_id, family, draft_no),
  CONSTRAINT lms_policy_drafts_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT lms_policy_drafts_scope_key UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE
);
CREATE TABLE public.lms_policy_draft_entries (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  version_no integer NOT NULL DEFAULT 1 CHECK (version_no = 1),
  operation_id text NOT NULL DEFAULT 'lms.policy.draft.entry' CHECK (btrim(operation_id) <> ''),
  draft_id uuid NOT NULL,
  position integer NOT NULL CHECK (position BETWEEN 0 AND 49),
  host text,
  path_prefix text,
  allow_subdomains boolean,
  redirect_policy text,
  tracking_params_allowed boolean,
  age_safety_status text,
  accessibility_status text,
  link_status text,
  link_checked_at timestamptz,
  alternative_url text,
  category text,
  limit_bytes bigint CHECK (limit_bytes > 0),
  resumable_approved boolean,
  evidence_ref text,
  resumable_evidence_ref text,
  PRIMARY KEY (tenant_id, organization_id, draft_id, position),
  CONSTRAINT lms_policy_draft_entries_kind CHECK (
    (host IS NOT NULL AND path_prefix IS NOT NULL AND category IS NULL)
    OR (category IS NOT NULL AND limit_bytes IS NOT NULL AND host IS NULL)
  ),
  FOREIGN KEY (tenant_id, organization_id, draft_id)
    REFERENCES public.lms_policy_drafts (tenant_id, organization_id, id) ON DELETE CASCADE
);
CREATE TABLE public.lms_policy_draft_returns (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  version_no integer NOT NULL DEFAULT 1 CHECK (version_no = 1),
  draft_id uuid NOT NULL,
  returned_by uuid NOT NULL,
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  intent_id text NOT NULL CHECK (btrim(intent_id) <> ''),
  request text NOT NULL CHECK (btrim(request) <> ''),
  operation_id text NOT NULL CHECK (btrim(operation_id) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, draft_id),
  CONSTRAINT lms_policy_draft_returns_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  FOREIGN KEY (tenant_id, organization_id, draft_id)
    REFERENCES public.lms_policy_drafts (tenant_id, organization_id, id) ON DELETE CASCADE
);
ALTER TABLE public.lms_policy_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_policy_drafts_deny_direct ON public.lms_policy_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.lms_policy_drafts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.lms_policy_drafts TO service_role;
CREATE TRIGGER lms_policy_drafts_append_only BEFORE UPDATE OR DELETE ON public.lms_policy_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_record_custody();
CREATE TRIGGER lms_policy_drafts_no_truncate BEFORE TRUNCATE ON public.lms_policy_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();
ALTER TABLE public.lms_policy_draft_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_policy_draft_entries_deny_direct ON public.lms_policy_draft_entries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.lms_policy_draft_entries FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.lms_policy_draft_entries TO service_role;
CREATE TRIGGER lms_policy_draft_entries_append_only BEFORE UPDATE OR DELETE ON public.lms_policy_draft_entries
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_record_custody();
CREATE TRIGGER lms_policy_draft_entries_no_truncate BEFORE TRUNCATE ON public.lms_policy_draft_entries
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();
ALTER TABLE public.lms_policy_draft_returns ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_policy_draft_returns_deny_direct ON public.lms_policy_draft_returns
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.lms_policy_draft_returns FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.lms_policy_draft_returns TO service_role;
CREATE TRIGGER lms_policy_draft_returns_append_only BEFORE UPDATE OR DELETE ON public.lms_policy_draft_returns
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_record_custody();
CREATE TRIGGER lms_policy_draft_returns_no_truncate BEFORE TRUNCATE ON public.lms_policy_draft_returns
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();
COMMIT;
