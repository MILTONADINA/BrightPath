-- Feature 66 FR-001/002/004/007; feature 69 FR-005; A1-A4 (2026-12-22).
-- Additive version store only. No legacy projection is rewritten or imported.
-- Restore path: additive. Reversal is a new migration that drops, in this order,
--   the tables public.lms_governance_capability_entries,
--   public.lms_governance_resource_entries,
--   public.lms_governance_transfer_limit_entries and public.lms_governance_versions
--   (their triggers go with them), then the functions
--   public.lms_governance_entry_position(), public.lms_governance_entries_complete()
--   and public.lms_governance_history_guard(). Rows written since apply are lost by
--   the removal, so export them first if they must be kept.
BEGIN;
CREATE TABLE public.lms_governance_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('lms_capability_profile', 'lms_external_resource_registry', 'lms_transfer_limits')),
  version_no integer NOT NULL CHECK (version_no > 0),
  intent_id text NOT NULL CHECK (btrim(intent_id) <> ''),
  source_ref text NOT NULL CHECK (btrim(source_ref) <> ''),
  actor_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  profile_version text NOT NULL CHECK (btrim(profile_version) <> ''),
  artifact_ref text NOT NULL CHECK (btrim(artifact_ref) <> ''),
  provenance text NOT NULL CHECK (btrim(provenance) <> ''),
  state text NOT NULL CHECK (state IN ('published', 'withdrawn')),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz NOT NULL,
  entry_count integer NOT NULL CHECK (entry_count BETWEEN 0 AND 500),
  operation_id text NOT NULL CHECK (operation_id = 'lms.governance.' || family || '.publish'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_governance_window CHECK (effective_to > effective_from),
  CONSTRAINT lms_governance_withdrawn_empty CHECK (state = 'published' OR entry_count = 0),
  CONSTRAINT lms_governance_separation CHECK (family = 'lms_capability_profile' OR actor_id <> subject_id),
  CONSTRAINT lms_governance_scope_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id),
  CONSTRAINT lms_governance_version_key UNIQUE (tenant_id, organization_id, family, version_no),
  CONSTRAINT lms_governance_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT lms_governance_family_scope_key UNIQUE (tenant_id, organization_id, id, family)
);
ALTER TABLE public.lms_governance_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_governance_deny_direct ON public.lms_governance_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.lms_governance_versions FROM anon, authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.lms_governance_versions FROM service_role;
GRANT SELECT, INSERT ON public.lms_governance_versions TO service_role;
CREATE FUNCTION public.lms_governance_history_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'LMS_GOVERNANCE_HISTORY_IMMUTABLE' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER lms_governance_no_mutation BEFORE UPDATE OR DELETE
  ON public.lms_governance_versions FOR EACH ROW
  EXECUTE FUNCTION public.lms_governance_history_guard();
CREATE TRIGGER lms_governance_no_truncate BEFORE TRUNCATE
  ON public.lms_governance_versions FOR EACH STATEMENT
  EXECUTE FUNCTION public.lms_governance_history_guard();
-- The entries of one version, one table per family.
CREATE TABLE public.lms_governance_capability_entries (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  version_id uuid NOT NULL,
  family text NOT NULL DEFAULT 'lms_capability_profile' CHECK (family = 'lms_capability_profile'),
  position integer NOT NULL CHECK (position >= 0),
  version_no integer NOT NULL CHECK (version_no > 0),
  operation_id text NOT NULL CHECK (btrim(operation_id) <> ''),
  capability text NOT NULL CHECK (btrim(capability) <> ''),
  outcome_id text NOT NULL CHECK (btrim(outcome_id) <> ''),
  admitted_operation_id text NOT NULL CHECK (btrim(admitted_operation_id) <> ''),
  guardian_reads_enabled boolean NOT NULL,
  guardian_operation_id text,
  CONSTRAINT lms_governance_capability_guardian CHECK (
    NOT guardian_reads_enabled OR btrim(coalesce(guardian_operation_id, '')) <> ''
  ),
  CONSTRAINT lms_governance_capability_pkey PRIMARY KEY (tenant_id, organization_id, version_id, position),
  CONSTRAINT lms_governance_capability_identity_key UNIQUE (tenant_id, organization_id, version_id, capability),
  FOREIGN KEY (tenant_id, organization_id, version_id, family)
    REFERENCES public.lms_governance_versions (tenant_id, organization_id, id, family)
);
ALTER TABLE public.lms_governance_capability_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_governance_capability_entries_deny_direct ON public.lms_governance_capability_entries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.lms_governance_capability_entries FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.lms_governance_capability_entries TO service_role;
CREATE TRIGGER lms_governance_capability_entries_no_mutation BEFORE UPDATE OR DELETE ON public.lms_governance_capability_entries
  FOR EACH ROW EXECUTE FUNCTION public.lms_governance_history_guard();
CREATE TRIGGER lms_governance_capability_entries_no_truncate BEFORE TRUNCATE ON public.lms_governance_capability_entries
  FOR EACH STATEMENT EXECUTE FUNCTION public.lms_governance_history_guard();

CREATE TABLE public.lms_governance_resource_entries (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  version_id uuid NOT NULL,
  family text NOT NULL DEFAULT 'lms_external_resource_registry' CHECK (family = 'lms_external_resource_registry'),
  position integer NOT NULL CHECK (position >= 0),
  version_no integer NOT NULL CHECK (version_no > 0),
  operation_id text NOT NULL CHECK (btrim(operation_id) <> ''),
  host text NOT NULL CHECK (btrim(host) <> ''),
  path_prefix text NOT NULL CHECK (btrim(path_prefix) <> ''),
  allow_subdomains boolean NOT NULL,
  redirect_policy text NOT NULL CHECK (redirect_policy IN ('none', 'approved_only')),
  tracking_params_allowed boolean NOT NULL,
  age_safety_status text NOT NULL CHECK (age_safety_status IN ('approved', 'unreviewed', 'refused')),
  accessibility_status text NOT NULL CHECK (accessibility_status IN ('approved', 'unreviewed', 'refused')),
  link_status text NOT NULL CHECK (link_status IN ('available', 'unavailable')),
  link_checked_at timestamptz NOT NULL,
  alternative_url text CHECK (alternative_url LIKE 'https://%'),
  CONSTRAINT lms_governance_resource_pkey PRIMARY KEY (tenant_id, organization_id, version_id, position),
  CONSTRAINT lms_governance_resource_identity_key UNIQUE (tenant_id, organization_id, version_id, host, path_prefix),
  FOREIGN KEY (tenant_id, organization_id, version_id, family)
    REFERENCES public.lms_governance_versions (tenant_id, organization_id, id, family)
);
ALTER TABLE public.lms_governance_resource_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_governance_resource_entries_deny_direct ON public.lms_governance_resource_entries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.lms_governance_resource_entries FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.lms_governance_resource_entries TO service_role;
CREATE TRIGGER lms_governance_resource_entries_no_mutation BEFORE UPDATE OR DELETE ON public.lms_governance_resource_entries
  FOR EACH ROW EXECUTE FUNCTION public.lms_governance_history_guard();
CREATE TRIGGER lms_governance_resource_entries_no_truncate BEFORE TRUNCATE ON public.lms_governance_resource_entries
  FOR EACH STATEMENT EXECUTE FUNCTION public.lms_governance_history_guard();

CREATE TABLE public.lms_governance_transfer_limit_entries (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  version_id uuid NOT NULL,
  family text NOT NULL DEFAULT 'lms_transfer_limits' CHECK (family = 'lms_transfer_limits'),
  position integer NOT NULL CHECK (position >= 0),
  version_no integer NOT NULL CHECK (version_no > 0),
  operation_id text NOT NULL CHECK (btrim(operation_id) <> ''),
  category text NOT NULL CHECK (btrim(category) <> ''),
  limit_bytes bigint NOT NULL CHECK (limit_bytes > 0 AND limit_bytes <= 9007199254740991),
  resumable_approved boolean NOT NULL,
  evidence_ref text NOT NULL CHECK (btrim(evidence_ref) <> ''),
  resumable_evidence_ref text,
  CONSTRAINT lms_governance_transfer_resumable CHECK (
    NOT resumable_approved OR btrim(coalesce(resumable_evidence_ref, '')) <> ''
  ),
  CONSTRAINT lms_governance_transfer_limit_pkey PRIMARY KEY (tenant_id, organization_id, version_id, position),
  CONSTRAINT lms_governance_transfer_limit_identity_key UNIQUE (tenant_id, organization_id, version_id, category),
  FOREIGN KEY (tenant_id, organization_id, version_id, family)
    REFERENCES public.lms_governance_versions (tenant_id, organization_id, id, family)
);
ALTER TABLE public.lms_governance_transfer_limit_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_governance_transfer_limit_entries_deny_direct ON public.lms_governance_transfer_limit_entries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.lms_governance_transfer_limit_entries FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.lms_governance_transfer_limit_entries TO service_role;
CREATE TRIGGER lms_governance_transfer_limit_entries_no_mutation BEFORE UPDATE OR DELETE ON public.lms_governance_transfer_limit_entries
  FOR EACH ROW EXECUTE FUNCTION public.lms_governance_history_guard();
CREATE TRIGGER lms_governance_transfer_limit_entries_no_truncate BEFORE TRUNCATE ON public.lms_governance_transfer_limit_entries
  FOR EACH STATEMENT EXECUTE FUNCTION public.lms_governance_history_guard();

-- A stored version's entries are complete and closed: positions stay below the
-- declared count, and the count is met when the writing transaction commits.
CREATE FUNCTION public.lms_governance_entry_position() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.lms_governance_versions v
    WHERE v.tenant_id = NEW.tenant_id AND v.organization_id = NEW.organization_id
      AND v.id = NEW.version_id AND NEW.position < v.entry_count
      AND v.version_no = NEW.version_no AND v.operation_id = NEW.operation_id
  ) THEN
    RAISE EXCEPTION 'LMS_GOVERNANCE_HISTORY_IMMUTABLE' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER lms_governance_capability_entries_position BEFORE INSERT ON public.lms_governance_capability_entries
  FOR EACH ROW EXECUTE FUNCTION public.lms_governance_entry_position();
CREATE TRIGGER lms_governance_resource_entries_position BEFORE INSERT ON public.lms_governance_resource_entries
  FOR EACH ROW EXECUTE FUNCTION public.lms_governance_entry_position();
CREATE TRIGGER lms_governance_transfer_limit_entries_position BEFORE INSERT ON public.lms_governance_transfer_limit_entries
  FOR EACH ROW EXECUTE FUNCTION public.lms_governance_entry_position();

CREATE FUNCTION public.lms_governance_entries_complete() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE stored bigint;
BEGIN
  SELECT (SELECT count(*) FROM public.lms_governance_capability_entries e
            WHERE e.tenant_id = NEW.tenant_id AND e.organization_id = NEW.organization_id AND e.version_id = NEW.id)
       + (SELECT count(*) FROM public.lms_governance_resource_entries e
            WHERE e.tenant_id = NEW.tenant_id AND e.organization_id = NEW.organization_id AND e.version_id = NEW.id)
       + (SELECT count(*) FROM public.lms_governance_transfer_limit_entries e
            WHERE e.tenant_id = NEW.tenant_id AND e.organization_id = NEW.organization_id AND e.version_id = NEW.id)
    INTO stored;
  IF stored <> NEW.entry_count THEN
    RAISE EXCEPTION 'LMS_GOVERNANCE_ENTRIES_INCOMPLETE' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER lms_governance_entries_complete
  AFTER INSERT ON public.lms_governance_versions
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.lms_governance_entries_complete();
COMMIT;
