-- feature-92-tvet-placement, integration round: FR-013 / US-92.6 result versions,
-- FR-015 / FR-017 placement cases, FR-014 / US-92.7 log-sync provenance.
-- One transaction; the three sections below were written by separate coder groups.

BEGIN;

-- ===== section from 20261112063034_placement_result_versions.sql =====
-- FR-013 / US-92.6 (feature-92-tvet-placement): published, appealable placement
-- result versions and the appeals lodged against them.
--
-- * placement_result_versions is the ONLY source the separately governed
--   award/grade projection may read (through the backend read helper). A row is
--   written when an FR-012 outcome is published, or when an appeal is resolved
--   by a configured authority. Rows are never updated: a later publication or an
--   appeal resolution appends a new version with a supersession link.
-- * version_no is a per-placement compare-and-set counter: (tenant_id,
--   placement_id, version_no) is unique, so two publishers on the same base
--   version cannot both commit. supersedes is unique too, so history is a
--   single linear chain within one placement (composite FK).
-- * intent_id is unique per placement in each table: a replay returns the
--   stored row and never creates a second version or appeal.
-- * Each FR-012 outcome is published at most once (partial unique index).
-- * An appeal is open while no version references it; it is resolved only by
--   the superseding version whose appeal_id names it (unique).
-- * industry_attachments.final_score is never written by this path.
-- * Clients never touch these tables: RLS is enabled with deny-direct policies
--   for anon/authenticated; the backend (service_role) writes them.


CREATE TABLE IF NOT EXISTS public.placement_result_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  placement_id uuid NOT NULL REFERENCES public.industry_attachments(id) ON DELETE RESTRICT,
  version_no integer NOT NULL CHECK (version_no >= 1),
  outcome_id uuid NOT NULL REFERENCES public.placement_outcomes(id) ON DELETE RESTRICT,
  outcome_kind varchar(16) NOT NULL
    CHECK (outcome_kind IN ('completed', 'incomplete', 'suspended', 'terminated')),
  basis varchar(24) NOT NULL
    CHECK (basis IN ('publication', 'appeal_resolution')),
  appeal_id uuid NULL,
  appeal_decision varchar(16) NULL
    CHECK (appeal_decision IS NULL OR appeal_decision IN ('upheld', 'varied')),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 2000),
  rule_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  published_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL,
  supersedes uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_result_versions_first_has_no_predecessor
    CHECK ((version_no = 1) = (supersedes IS NULL)),
  CONSTRAINT placement_result_versions_basis_appeal
    CHECK (
      (basis = 'appeal_resolution' AND appeal_id IS NOT NULL AND appeal_decision IS NOT NULL)
      OR (basis = 'publication' AND appeal_id IS NULL AND appeal_decision IS NULL)
    ),
  CONSTRAINT placement_result_versions_scope_key UNIQUE (tenant_id, placement_id, id),
  CONSTRAINT placement_result_versions_version_key UNIQUE (tenant_id, placement_id, version_no),
  CONSTRAINT placement_result_versions_intent_key UNIQUE (tenant_id, placement_id, intent_id),
  CONSTRAINT placement_result_versions_supersedes_key UNIQUE (tenant_id, supersedes),
  CONSTRAINT placement_result_versions_appeal_key UNIQUE (tenant_id, appeal_id),
  CONSTRAINT placement_result_versions_supersedes_fk
    FOREIGN KEY (tenant_id, placement_id, supersedes)
    REFERENCES public.placement_result_versions (tenant_id, placement_id, id)
    ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS placement_result_versions_outcome_published_key
  ON public.placement_result_versions (tenant_id, outcome_id)
  WHERE basis = 'publication';

CREATE INDEX IF NOT EXISTS placement_result_versions_latest_idx
  ON public.placement_result_versions (tenant_id, organization_id, placement_id, version_no DESC);

CREATE TABLE IF NOT EXISTS public.placement_result_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  placement_id uuid NOT NULL REFERENCES public.industry_attachments(id) ON DELETE RESTRICT,
  result_version_id uuid NOT NULL,
  grounds text NOT NULL CHECK (char_length(grounds) BETWEEN 1 AND 4000),
  opened_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_result_appeals_scope_key UNIQUE (tenant_id, placement_id, id),
  CONSTRAINT placement_result_appeals_intent_key UNIQUE (tenant_id, placement_id, intent_id),
  CONSTRAINT placement_result_appeals_version_key UNIQUE (tenant_id, result_version_id),
  CONSTRAINT placement_result_appeals_version_fk
    FOREIGN KEY (tenant_id, placement_id, result_version_id)
    REFERENCES public.placement_result_versions (tenant_id, placement_id, id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS placement_result_appeals_placement_idx
  ON public.placement_result_appeals (tenant_id, organization_id, placement_id, created_at DESC);

ALTER TABLE public.placement_result_versions
  DROP CONSTRAINT IF EXISTS placement_result_versions_appeal_fk;
ALTER TABLE public.placement_result_versions
  ADD CONSTRAINT placement_result_versions_appeal_fk
  FOREIGN KEY (tenant_id, placement_id, appeal_id)
  REFERENCES public.placement_result_appeals (tenant_id, placement_id, id)
  ON DELETE RESTRICT;

-- Row level security: static, per table. No client role reads or writes.
ALTER TABLE public.placement_result_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placement_result_appeals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS placement_result_versions_deny_direct ON public.placement_result_versions;
CREATE POLICY placement_result_versions_deny_direct ON public.placement_result_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS placement_result_appeals_deny_direct ON public.placement_result_appeals;
CREATE POLICY placement_result_appeals_deny_direct ON public.placement_result_appeals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.placement_result_versions FROM anon, authenticated;
REVOKE ALL ON public.placement_result_appeals FROM anon, authenticated;

-- Append-only: history is immutable; supersession appends, it never overwrites.
-- public.placement_assessment_rows_append_only() is defined by
-- 20261110174245_placement_assessment_schemas.sql.
DROP TRIGGER IF EXISTS placement_result_versions_append_only ON public.placement_result_versions;
CREATE TRIGGER placement_result_versions_append_only
  BEFORE UPDATE OR DELETE ON public.placement_result_versions
  FOR EACH ROW EXECUTE FUNCTION public.placement_assessment_rows_append_only();

DROP TRIGGER IF EXISTS placement_result_appeals_append_only ON public.placement_result_appeals;
CREATE TRIGGER placement_result_appeals_append_only
  BEFORE UPDATE OR DELETE ON public.placement_result_appeals
  FOR EACH ROW EXECUTE FUNCTION public.placement_assessment_rows_append_only();

-- ===== section from 20261112064637_92_placement_cases.sql =====
-- FR-015 / FR-017 (feature-92-tvet-placement): explicit placement case states
-- and their human-chosen recovery routes.
--
-- * placement_cases: one recorded case (employer_outage, changed_supervisor,
--   unsafe_placement, disputed_entry, device_loss, early_termination) against
--   one placement, with a required human owner. Only state, case_version and
--   updated_at may change, forward only (open -> routed -> closed, never back).
--   duplicate_sync is answered by the sync operation itself and is never a row
--   here. At most one not-closed case of each kind per placement.
-- * placement_case_routes: the append-only human recovery decisions of a case.
--   A route row is never updated or deleted. No column holds an interval, a
--   deadline or a threshold (spec open question 4 is undecided) and no
--   time-based path writes either table.
--
-- Backend Prisma (service_role) is the only writer; direct client access is
-- denied by static per-table policies.


CREATE TABLE IF NOT EXISTS public.placement_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  placement_id uuid NOT NULL REFERENCES public.industry_attachments(id) ON DELETE RESTRICT,
  kind varchar(32) NOT NULL CHECK (kind IN (
    'employer_outage', 'changed_supervisor', 'unsafe_placement',
    'disputed_entry', 'device_loss', 'early_termination'
  )),
  state varchar(16) NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'routed', 'closed')),
  case_version integer NOT NULL DEFAULT 1 CHECK (case_version >= 1),
  owner_id uuid NOT NULL,
  placement_base_version integer NOT NULL CHECK (placement_base_version >= 1),
  placement_status_at_open varchar(50) NOT NULL,
  suspended_placement boolean NOT NULL DEFAULT false,
  subject_id uuid NULL,
  declared_unsynced_count integer NULL CHECK (declared_unsynced_count IS NULL OR declared_unsynced_count BETWEEN 0 AND 100000),
  synced_entry_count integer NULL CHECK (synced_entry_count IS NULL OR synced_entry_count >= 0),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 1000),
  intent_id varchar(128) NOT NULL,
  opened_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_cases_intent_key UNIQUE (tenant_id, placement_id, intent_id),
  CONSTRAINT placement_cases_subject_check CHECK (
    (kind IN ('changed_supervisor', 'disputed_entry')) = (subject_id IS NOT NULL)
  ),
  CONSTRAINT placement_cases_device_loss_check CHECK (
    (kind = 'device_loss') = (declared_unsynced_count IS NOT NULL AND synced_entry_count IS NOT NULL)
  ),
  CONSTRAINT placement_cases_suspend_check CHECK (
    suspended_placement = false OR kind = 'unsafe_placement'
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS placement_cases_one_live_per_kind_key
  ON public.placement_cases (tenant_id, placement_id, kind)
  WHERE state <> 'closed';

CREATE INDEX IF NOT EXISTS placement_cases_placement_idx
  ON public.placement_cases (tenant_id, organization_id, placement_id, created_at DESC);

ALTER TABLE public.placement_cases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS placement_cases_deny_direct ON public.placement_cases;
CREATE POLICY placement_cases_deny_direct ON public.placement_cases
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.placement_cases FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.placement_cases_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'placement_cases rows are never deleted'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.state = 'closed'
    OR NEW.case_version <> OLD.case_version + 1
    OR (OLD.state = 'routed' AND NEW.state = 'open')
    OR NEW.state = 'open'
    OR (NEW.id, NEW.tenant_id, NEW.organization_id, NEW.placement_id, NEW.kind,
        NEW.owner_id, NEW.placement_base_version, NEW.placement_status_at_open,
        NEW.suspended_placement, NEW.subject_id, NEW.declared_unsynced_count,
        NEW.synced_entry_count, NEW.reason, NEW.intent_id, NEW.opened_by,
        NEW.created_at)
       IS DISTINCT FROM
       (OLD.id, OLD.tenant_id, OLD.organization_id, OLD.placement_id, OLD.kind,
        OLD.owner_id, OLD.placement_base_version, OLD.placement_status_at_open,
        OLD.suspended_placement, OLD.subject_id, OLD.declared_unsynced_count,
        OLD.synced_entry_count, OLD.reason, OLD.intent_id, OLD.opened_by,
        OLD.created_at)
  THEN
    RAISE EXCEPTION 'placement_cases only advances state forward by one version'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS placement_cases_guard ON public.placement_cases;
CREATE TRIGGER placement_cases_guard
  BEFORE UPDATE OR DELETE ON public.placement_cases
  FOR EACH ROW EXECUTE FUNCTION public.placement_cases_guard();

CREATE TABLE IF NOT EXISTS public.placement_case_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  case_id uuid NOT NULL REFERENCES public.placement_cases(id) ON DELETE RESTRICT,
  route varchar(32) NOT NULL CHECK (route IN (
    'emergency', 'transfer', 'review', 'explicit_incomplete', 'truthful_loss'
  )),
  base_case_version integer NOT NULL CHECK (base_case_version >= 1),
  outcome_id uuid NULL REFERENCES public.placement_outcomes(id) ON DELETE RESTRICT,
  closes_case boolean NOT NULL DEFAULT false,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 1000),
  decided_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_case_routes_intent_key UNIQUE (tenant_id, case_id, intent_id),
  CONSTRAINT placement_case_routes_version_key UNIQUE (tenant_id, case_id, base_case_version),
  CONSTRAINT placement_case_routes_outcome_check CHECK (
    (route = 'explicit_incomplete') = (outcome_id IS NOT NULL)
  ),
  CONSTRAINT placement_case_routes_close_check CHECK (
    route NOT IN ('explicit_incomplete', 'truthful_loss') OR closes_case = true
  )
);

CREATE INDEX IF NOT EXISTS placement_case_routes_case_idx
  ON public.placement_case_routes (tenant_id, case_id, created_at);

ALTER TABLE public.placement_case_routes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS placement_case_routes_deny_direct ON public.placement_case_routes;
CREATE POLICY placement_case_routes_deny_direct ON public.placement_case_routes
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.placement_case_routes FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.placement_case_routes_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'placement_case_routes rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS placement_case_routes_guard ON public.placement_case_routes;
CREATE TRIGGER placement_case_routes_guard
  BEFORE UPDATE OR DELETE ON public.placement_case_routes
  FOR EACH ROW EXECUTE FUNCTION public.placement_case_routes_guard();

-- ===== section from 20261112065304_92_placement_log_sync.sql =====
-- FR-014 / FR-015 / US-92.7 (feature-92-tvet-placement): bounded learner
-- log-entry sync provenance.
--
-- * placement_log_sync_records: one immutable row per learner-authored entry
--   committed through the sync operation. It binds the client-generated stable
--   identity, the device id and per-device sequence, the server-computed
--   content digest and the server receive time to exactly one
--   attachment_logbooks row. The client authored time is a claim only.
-- * Uniques make a duplicate submit resolve to the stored row and stop a
--   second work record: one row per (placement, author, client identity), per
--   (placement, author, device, sequence), per logbook entry and per intent.
-- * Tenant + leaf-school scoped (tenant_id, organization_id). RLS is enabled
--   and direct client access is denied: the NestJS backend (service_role) is
--   the only path. UPDATE and DELETE are blocked for every role by trigger.
-- * Expand-only and reversible: DROP TABLE public.placement_log_sync_records
--   and DROP FUNCTION public.placement_log_sync_records_append_only().


CREATE TABLE IF NOT EXISTS public.placement_log_sync_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  placement_id uuid NOT NULL REFERENCES public.industry_attachments(id) ON DELETE RESTRICT,
  logbook_id uuid NOT NULL REFERENCES public.attachment_logbooks(id) ON DELETE RESTRICT,
  author_id uuid NOT NULL,
  client_entry_id uuid NOT NULL,
  device_id varchar(128) NOT NULL CHECK (device_id ~ '^[A-Za-z0-9._:-]{1,128}$'),
  device_seq bigint NOT NULL CHECK (device_seq >= 1),
  origin varchar(16) NOT NULL CHECK (origin IN ('online', 'offline')),
  content_digest varchar(64) NOT NULL CHECK (content_digest ~ '^[0-9a-f]{64}$'),
  entry_version integer NOT NULL CHECK (entry_version >= 1),
  client_authored_at timestamptz NULL,
  server_received_at timestamptz NOT NULL DEFAULT now(),
  intent_id varchar(128) NOT NULL CHECK (char_length(intent_id) BETWEEN 1 AND 128),
  CONSTRAINT placement_log_sync_identity_key UNIQUE (tenant_id, placement_id, author_id, client_entry_id),
  CONSTRAINT placement_log_sync_device_seq_key UNIQUE (tenant_id, placement_id, author_id, device_id, device_seq),
  CONSTRAINT placement_log_sync_logbook_key UNIQUE (tenant_id, logbook_id),
  CONSTRAINT placement_log_sync_intent_key UNIQUE (tenant_id, placement_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_placement_log_sync_scope
  ON public.placement_log_sync_records (tenant_id, organization_id, placement_id);

ALTER TABLE public.placement_log_sync_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_log_sync_records_deny_direct" ON public.placement_log_sync_records;
CREATE POLICY "placement_log_sync_records_deny_direct" ON public.placement_log_sync_records
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON public.placement_log_sync_records FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.placement_log_sync_records_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'placement_log_sync_records is append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS placement_log_sync_records_append_only ON public.placement_log_sync_records;
CREATE TRIGGER placement_log_sync_records_append_only
  BEFORE UPDATE OR DELETE ON public.placement_log_sync_records
  FOR EACH ROW EXECUTE FUNCTION public.placement_log_sync_records_append_only();

COMMIT;
