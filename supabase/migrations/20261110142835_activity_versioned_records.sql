-- BP-ACTIVITY-* versioned records (features/feature-03-activities.md).
-- FR-002 participation, FR-003 schedule versions, FR-004 result versions,
-- FR-005 recognition projections, FR-006 media publications, FR-009 intent
-- uniqueness. Additive only: no legacy table is altered beyond a unique index,
-- no result or recognition history is cascade-deleted. Every table carries
-- tenant_id and the school leaf organization_id with same-scope composite FKs.

-- Composite scope target for same-leaf foreign keys (additive).
CREATE UNIQUE INDEX IF NOT EXISTS idx_extra_curricular_activities_tenant_org_id
  ON public.extra_curricular_activities (tenant_id, organization_id, id);

-- Version and result rows are append-only: any UPDATE or DELETE is refused.
CREATE OR REPLACE FUNCTION public.activity_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'activity version records are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

-- FR-003: schedule head. The version rows below are immutable.
CREATE TABLE IF NOT EXISTS public.activity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  activity_id uuid NOT NULL,
  current_version integer NOT NULL DEFAULT 1 CHECK (current_version > 0),
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT activity_events_scope_id UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT activity_events_activity_fk FOREIGN KEY (tenant_id, organization_id, activity_id)
    REFERENCES public.extra_curricular_activities (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.activity_event_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  event_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  supersedes_version integer CHECK (supersedes_version IS NULL OR supersedes_version > 0),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  location text CHECK (location IS NULL OR length(location) <= 255),
  created_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (length(intent_id) BETWEEN 1 AND 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT activity_event_versions_time_order CHECK (ends_at > starts_at),
  CONSTRAINT activity_event_versions_version UNIQUE (event_id, version),
  CONSTRAINT activity_event_versions_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT activity_event_versions_event_fk FOREIGN KEY (tenant_id, organization_id, event_id)
    REFERENCES public.activity_events (tenant_id, organization_id, id) ON DELETE RESTRICT
);

-- FR-002: one enrolment per learner, activity and period; intent replay is unique.
CREATE TABLE IF NOT EXISTS public.activity_participation_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  activity_id uuid NOT NULL,
  learner_id uuid NOT NULL,
  period_id text NOT NULL CHECK (length(period_id) BETWEEN 1 AND 64),
  status text NOT NULL DEFAULT 'enrolled' CHECK (status IN ('enrolled', 'withdrawn')),
  consent_ref uuid NOT NULL,
  custody_ref uuid NOT NULL,
  consent_checked_at timestamptz NOT NULL,
  custody_checked_at timestamptz NOT NULL,
  eligibility_checked_at timestamptz NOT NULL,
  intent_id text NOT NULL CHECK (length(intent_id) BETWEEN 1 AND 128),
  effective_from timestamptz NOT NULL DEFAULT now(),
  effective_to timestamptz,
  withdraw_intent_id text CHECK (withdraw_intent_id IS NULL OR length(withdraw_intent_id) BETWEEN 1 AND 128),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT activity_participation_records_scope_id UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT activity_participation_records_period UNIQUE (tenant_id, organization_id, activity_id, learner_id, period_id),
  CONSTRAINT activity_participation_records_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT activity_participation_records_withdraw_intent UNIQUE (tenant_id, withdraw_intent_id),
  CONSTRAINT activity_participation_records_activity_fk FOREIGN KEY (tenant_id, organization_id, activity_id)
    REFERENCES public.extra_curricular_activities (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT activity_participation_records_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT
);

-- FR-004: private results. Version rows are append-only; corrections append.
CREATE TABLE IF NOT EXISTS public.activity_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  participation_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT activity_results_scope_id UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT activity_results_participation_fk FOREIGN KEY (tenant_id, organization_id, participation_id)
    REFERENCES public.activity_participation_records (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.activity_result_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  result_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  corrects_version integer CHECK (corrects_version IS NULL OR corrects_version > 0),
  value text NOT NULL CHECK (length(value) BETWEEN 1 AND 500),
  source_ref text NOT NULL CHECK (length(source_ref) BETWEEN 1 AND 255),
  reason text CHECK (reason IS NULL OR length(reason) <= 500),
  recorded_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (length(intent_id) BETWEEN 1 AND 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT activity_result_versions_version UNIQUE (result_id, version),
  CONSTRAINT activity_result_versions_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT activity_result_versions_result_fk FOREIGN KEY (tenant_id, organization_id, result_id)
    REFERENCES public.activity_results (tenant_id, organization_id, id) ON DELETE RESTRICT
);

-- FR-005: a recognition projection is separate from the private result.
-- At most one PUBLISHED projection per result (INV-CONC-030 convergence).
CREATE TABLE IF NOT EXISTS public.activity_recognitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  result_id uuid NOT NULL,
  state text NOT NULL CHECK (state IN ('WITHHELD', 'PUBLISHED', 'WITHDRAWN')),
  audience text NOT NULL CHECK (length(audience) BETWEEN 1 AND 64),
  minimization text NOT NULL DEFAULT 'label_only' CHECK (minimization IN ('label_only')),
  consent_ref uuid NOT NULL,
  consent_checked_at timestamptz NOT NULL,
  published_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (length(intent_id) BETWEEN 1 AND 128),
  withdrawn_by uuid,
  withdraw_reason text CHECK (withdraw_reason IS NULL OR length(withdraw_reason) BETWEEN 1 AND 500),
  withdraw_intent_id text CHECK (withdraw_intent_id IS NULL OR length(withdraw_intent_id) BETWEEN 1 AND 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT activity_recognitions_scope_id UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT activity_recognitions_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT activity_recognitions_withdraw_intent UNIQUE (tenant_id, withdraw_intent_id),
  CONSTRAINT activity_recognitions_result_fk FOREIGN KEY (tenant_id, organization_id, result_id)
    REFERENCES public.activity_results (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS activity_recognitions_one_published
  ON public.activity_recognitions (tenant_id, organization_id, result_id)
  WHERE state = 'PUBLISHED';

-- FR-006: one media object for one learner under learner-purpose consent.
-- scan_state_at_publish is recorded only when USABLE; the row is never shown
-- as published without it.
CREATE TABLE IF NOT EXISTS public.activity_media_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  media_object_id uuid NOT NULL,
  learner_id uuid NOT NULL,
  consent_ref uuid NOT NULL,
  consent_checked_at timestamptz NOT NULL,
  audience text NOT NULL CHECK (length(audience) BETWEEN 1 AND 64),
  scan_state_at_publish text NOT NULL CHECK (scan_state_at_publish = 'USABLE'),
  state text NOT NULL CHECK (state IN ('PUBLISHED', 'WITHDRAWN')),
  published_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (length(intent_id) BETWEEN 1 AND 128),
  withdrawn_by uuid,
  withdraw_reason text CHECK (withdraw_reason IS NULL OR length(withdraw_reason) BETWEEN 1 AND 500),
  withdraw_intent_id text CHECK (withdraw_intent_id IS NULL OR length(withdraw_intent_id) BETWEEN 1 AND 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT activity_media_publications_scope_id UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT activity_media_publications_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT activity_media_publications_withdraw_intent UNIQUE (tenant_id, withdraw_intent_id),
  CONSTRAINT activity_media_publications_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS activity_media_publications_one_published
  ON public.activity_media_publications (tenant_id, organization_id, media_object_id, learner_id)
  WHERE state = 'PUBLISHED';

CREATE INDEX IF NOT EXISTS idx_activity_events_scope ON public.activity_events (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_activity_participation_scope ON public.activity_participation_records (tenant_id, organization_id, activity_id);
CREATE INDEX IF NOT EXISTS idx_activity_results_scope ON public.activity_results (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_activity_recognitions_scope ON public.activity_recognitions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_activity_media_scope ON public.activity_media_publications (tenant_id, organization_id);

CREATE TRIGGER activity_event_versions_append_only
  BEFORE UPDATE OR DELETE ON public.activity_event_versions
  FOR EACH ROW EXECUTE FUNCTION public.activity_append_only_guard();
CREATE TRIGGER activity_result_versions_append_only
  BEFORE UPDATE OR DELETE ON public.activity_result_versions
  FOR EACH ROW EXECUTE FUNCTION public.activity_append_only_guard();

-- Row level security (tenant-scoped), one static block per table. Backend
-- service_role bypasses RLS, so every backend query still predicates
-- tenant_id and organization_id. Version tables get no UPDATE policy: they
-- are append-only. Head tables may be updated (status, withdrawal) in tenant scope.

ALTER TABLE public.activity_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY activity_events_select_tenant ON public.activity_events
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
CREATE POLICY activity_events_insert_tenant ON public.activity_events
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
CREATE POLICY activity_events_update_tenant ON public.activity_events
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

ALTER TABLE public.activity_event_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY activity_event_versions_select_tenant ON public.activity_event_versions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
CREATE POLICY activity_event_versions_insert_tenant ON public.activity_event_versions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

ALTER TABLE public.activity_participation_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY activity_participation_records_select_tenant ON public.activity_participation_records
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
CREATE POLICY activity_participation_records_insert_tenant ON public.activity_participation_records
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
CREATE POLICY activity_participation_records_update_tenant ON public.activity_participation_records
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

ALTER TABLE public.activity_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY activity_results_select_tenant ON public.activity_results
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
CREATE POLICY activity_results_insert_tenant ON public.activity_results
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

ALTER TABLE public.activity_result_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY activity_result_versions_select_tenant ON public.activity_result_versions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
CREATE POLICY activity_result_versions_insert_tenant ON public.activity_result_versions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

ALTER TABLE public.activity_recognitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY activity_recognitions_select_tenant ON public.activity_recognitions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
CREATE POLICY activity_recognitions_insert_tenant ON public.activity_recognitions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
CREATE POLICY activity_recognitions_update_tenant ON public.activity_recognitions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

ALTER TABLE public.activity_media_publications ENABLE ROW LEVEL SECURITY;
CREATE POLICY activity_media_publications_select_tenant ON public.activity_media_publications
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
CREATE POLICY activity_media_publications_insert_tenant ON public.activity_media_publications
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
CREATE POLICY activity_media_publications_update_tenant ON public.activity_media_publications
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
