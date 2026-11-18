-- Feature 91 (TVET competency): versioned rule data, immutable unit versions,
-- programme references, attempts, component outcomes, invalidations,
-- accommodations, assessor qualifications and award decisions.
-- Expand-only. Every table is tenant + leaf-school scoped, RLS enabled with a
-- static deny-direct policy, and append-only for service_role (SELECT, INSERT).
-- No rule data is seeded: the accreditor rule is institution data
-- (OWNER-TVET-001); calculations refuse rather than guess.

CREATE TABLE IF NOT EXISTS public.competency_rule_versions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  rule_key        varchar(100) NOT NULL CHECK (btrim(rule_key) <> ''),
  version_no      integer NOT NULL CHECK (version_no >= 1),
  accreditor_ref  varchar(200) NOT NULL CHECK (btrim(accreditor_ref) <> ''),
  program_id      uuid REFERENCES public.programs(id) ON DELETE CASCADE,
  definition      jsonb NOT NULL CHECK (jsonb_typeof(definition) = 'object'),
  approved_by     uuid,
  approved_at     timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competency_rule_versions_approval_pair CHECK ((approved_by IS NULL) = (approved_at IS NULL)),
  CONSTRAINT competency_rule_versions_key UNIQUE (tenant_id, organization_id, rule_key, version_no)
);
CREATE INDEX IF NOT EXISTS idx_competency_rule_versions_program
  ON public.competency_rule_versions (tenant_id, organization_id, program_id);

CREATE TABLE IF NOT EXISTS public.competency_unit_versions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  unit_key          varchar(100) NOT NULL CHECK (btrim(unit_key) <> ''),
  version_no        integer NOT NULL CHECK (version_no >= 1),
  state             varchar(20) NOT NULL CHECK (state IN ('draft', 'published')),
  learning_outcomes jsonb NOT NULL CHECK (jsonb_typeof(learning_outcomes) = 'array'),
  required_evidence jsonb NOT NULL CHECK (jsonb_typeof(required_evidence) = 'array'),
  components        jsonb NOT NULL CHECK (jsonb_typeof(components) = 'array' AND jsonb_array_length(components) >= 1),
  hours             jsonb CHECK (hours IS NULL OR jsonb_typeof(hours) = 'array'),
  provenance        jsonb NOT NULL CHECK (jsonb_typeof(provenance) = 'object'),
  rule_version_id   uuid NOT NULL REFERENCES public.competency_rule_versions(id) ON DELETE RESTRICT,
  base_version      integer CHECK (base_version IS NULL OR base_version >= 1),
  supersedes        uuid REFERENCES public.competency_unit_versions(id) ON DELETE RESTRICT,
  created_by        uuid NOT NULL,
  intent_id         uuid NOT NULL,
  request_digest    varchar(64) NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competency_unit_versions_key UNIQUE (tenant_id, organization_id, unit_key, version_no),
  CONSTRAINT competency_unit_versions_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT competency_unit_versions_base CHECK (
    (version_no = 1 AND base_version IS NULL AND supersedes IS NULL)
    OR (version_no > 1 AND base_version = version_no - 1 AND supersedes IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.programme_unit_references (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  program_id      uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  unit_version_id uuid NOT NULL REFERENCES public.competency_unit_versions(id) ON DELETE RESTRICT,
  unit_key        varchar(100) NOT NULL,
  created_by      uuid NOT NULL,
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT programme_unit_references_unit UNIQUE (tenant_id, program_id, unit_version_id),
  CONSTRAINT programme_unit_references_intent UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_programme_unit_references_program
  ON public.programme_unit_references (tenant_id, organization_id, program_id);

CREATE TABLE IF NOT EXISTS public.competency_assessor_qualifications (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  staff_id        uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  rule_version_id uuid REFERENCES public.competency_rule_versions(id) ON DELETE RESTRICT,
  unit_key        varchar(100),
  valid_from      timestamptz NOT NULL,
  valid_until     timestamptz,
  external        boolean NOT NULL,
  granted_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competency_assessor_qualifications_target CHECK (rule_version_id IS NOT NULL OR unit_key IS NOT NULL),
  CONSTRAINT competency_assessor_qualifications_range CHECK (valid_until IS NULL OR valid_until > valid_from)
);
CREATE INDEX IF NOT EXISTS idx_competency_assessor_qualifications_staff
  ON public.competency_assessor_qualifications (tenant_id, organization_id, staff_id);

CREATE TABLE IF NOT EXISTS public.competency_attempts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id      uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  unit_version_id uuid NOT NULL REFERENCES public.competency_unit_versions(id) ON DELETE RESTRICT,
  rule_version_id uuid NOT NULL REFERENCES public.competency_rule_versions(id) ON DELETE RESTRICT,
  attempt_no      integer NOT NULL CHECK (attempt_no >= 1),
  policy_snapshot jsonb NOT NULL CHECK (jsonb_typeof(policy_snapshot) = 'object'),
  support_offered text,
  appeal_state    varchar(20) NOT NULL CHECK (appeal_state IN ('none')),
  opened_by       uuid NOT NULL,
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  opened_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competency_attempts_key UNIQUE (tenant_id, organization_id, student_id, unit_version_id, attempt_no),
  CONSTRAINT competency_attempts_intent UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.competency_accommodations (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id         uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  unit_version_id    uuid NOT NULL REFERENCES public.competency_unit_versions(id) ON DELETE RESTRICT,
  rule_version_id    uuid NOT NULL REFERENCES public.competency_rule_versions(id) ON DELETE RESTRICT,
  accommodation_key  varchar(100) NOT NULL CHECK (btrim(accommodation_key) <> ''),
  approved_by        uuid NOT NULL,
  approval_reference varchar(200) NOT NULL CHECK (btrim(approval_reference) <> ''),
  withdrawn          boolean NOT NULL,
  supersedes         uuid REFERENCES public.competency_accommodations(id) ON DELETE RESTRICT,
  intent_id          uuid NOT NULL,
  request_digest     varchar(64) NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competency_accommodations_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT competency_accommodations_supersedes UNIQUE (tenant_id, supersedes)
);

CREATE TABLE IF NOT EXISTS public.competency_component_outcomes (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  attempt_id        uuid NOT NULL REFERENCES public.competency_attempts(id) ON DELETE RESTRICT,
  student_id        uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  unit_version_id   uuid NOT NULL REFERENCES public.competency_unit_versions(id) ON DELETE RESTRICT,
  rule_version_id   uuid NOT NULL REFERENCES public.competency_rule_versions(id) ON DELETE RESTRICT,
  component_key     varchar(100) NOT NULL CHECK (btrim(component_key) <> ''),
  value             varchar(100) NOT NULL CHECK (btrim(value) <> ''),
  assessor_staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  evidence_form     varchar(100) NOT NULL,
  evidence_refs     jsonb NOT NULL CHECK (jsonb_typeof(evidence_refs) = 'array'),
  accommodation_id  uuid REFERENCES public.competency_accommodations(id) ON DELETE RESTRICT,
  intent_id         uuid NOT NULL,
  request_digest    varchar(64) NOT NULL,
  recorded_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competency_component_outcomes_key UNIQUE (tenant_id, attempt_id, component_key, assessor_staff_id),
  CONSTRAINT competency_component_outcomes_intent UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_competency_component_outcomes_student
  ON public.competency_component_outcomes (tenant_id, organization_id, student_id);

CREATE TABLE IF NOT EXISTS public.competency_outcome_invalidations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  outcome_id      uuid NOT NULL REFERENCES public.competency_component_outcomes(id) ON DELETE RESTRICT,
  reason          text NOT NULL CHECK (btrim(reason) <> ''),
  invalidated_by  uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competency_outcome_invalidations_outcome UNIQUE (tenant_id, outcome_id)
);

CREATE TABLE IF NOT EXISTS public.competency_award_decisions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id      uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  program_id      uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  rule_version_id uuid NOT NULL REFERENCES public.competency_rule_versions(id) ON DELETE RESTRICT,
  decision        varchar(20) NOT NULL CHECK (decision IN ('award', 'refuse', 'withdraw', 'correct')),
  evidence_set    jsonb NOT NULL CHECK (jsonb_typeof(evidence_set) = 'array'),
  reason          text NOT NULL CHECK (btrim(reason) <> ''),
  decided_by      uuid NOT NULL,
  supersedes      uuid REFERENCES public.competency_award_decisions(id) ON DELETE RESTRICT,
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competency_award_decisions_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT competency_award_decisions_supersedes UNIQUE (tenant_id, supersedes)
);
-- One head per learner and programme: a concurrent first decision loses.
CREATE UNIQUE INDEX IF NOT EXISTS uq_competency_award_decisions_first
  ON public.competency_award_decisions (tenant_id, organization_id, student_id, program_id)
  WHERE supersedes IS NULL;

-- Same-scope composite keys: a child row can only reference a parent of the
-- same tenant AND leaf school (cross-spec convention 8).
ALTER TABLE public.competency_rule_versions
  ADD CONSTRAINT competency_rule_versions_scope_key UNIQUE (tenant_id, organization_id, id);
ALTER TABLE public.competency_unit_versions
  ADD CONSTRAINT competency_unit_versions_scope_key UNIQUE (tenant_id, organization_id, id);
ALTER TABLE public.competency_attempts
  ADD CONSTRAINT competency_attempts_scope_key UNIQUE (tenant_id, organization_id, id);
ALTER TABLE public.competency_accommodations
  ADD CONSTRAINT competency_accommodations_scope_key UNIQUE (tenant_id, organization_id, id);
ALTER TABLE public.competency_component_outcomes
  ADD CONSTRAINT competency_component_outcomes_scope_key UNIQUE (tenant_id, organization_id, id);
ALTER TABLE public.competency_award_decisions
  ADD CONSTRAINT competency_award_decisions_scope_key UNIQUE (tenant_id, organization_id, id);
ALTER TABLE public.competency_unit_versions
  ADD CONSTRAINT competency_unit_versions_rule_version_id_scope_fk FOREIGN KEY (tenant_id, organization_id, rule_version_id)
  REFERENCES public.competency_rule_versions (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_unit_versions
  ADD CONSTRAINT competency_unit_versions_supersedes_scope_fk FOREIGN KEY (tenant_id, organization_id, supersedes)
  REFERENCES public.competency_unit_versions (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.programme_unit_references
  ADD CONSTRAINT programme_unit_references_unit_version_id_scope_fk FOREIGN KEY (tenant_id, organization_id, unit_version_id)
  REFERENCES public.competency_unit_versions (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_assessor_qualifications
  ADD CONSTRAINT competency_assessor_qualifications_rule_version_id_scope_fk FOREIGN KEY (tenant_id, organization_id, rule_version_id)
  REFERENCES public.competency_rule_versions (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_attempts
  ADD CONSTRAINT competency_attempts_unit_version_id_scope_fk FOREIGN KEY (tenant_id, organization_id, unit_version_id)
  REFERENCES public.competency_unit_versions (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_attempts
  ADD CONSTRAINT competency_attempts_rule_version_id_scope_fk FOREIGN KEY (tenant_id, organization_id, rule_version_id)
  REFERENCES public.competency_rule_versions (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_accommodations
  ADD CONSTRAINT competency_accommodations_unit_version_id_scope_fk FOREIGN KEY (tenant_id, organization_id, unit_version_id)
  REFERENCES public.competency_unit_versions (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_accommodations
  ADD CONSTRAINT competency_accommodations_rule_version_id_scope_fk FOREIGN KEY (tenant_id, organization_id, rule_version_id)
  REFERENCES public.competency_rule_versions (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_accommodations
  ADD CONSTRAINT competency_accommodations_supersedes_scope_fk FOREIGN KEY (tenant_id, organization_id, supersedes)
  REFERENCES public.competency_accommodations (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_component_outcomes
  ADD CONSTRAINT competency_component_outcomes_attempt_id_scope_fk FOREIGN KEY (tenant_id, organization_id, attempt_id)
  REFERENCES public.competency_attempts (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_component_outcomes
  ADD CONSTRAINT competency_component_outcomes_unit_version_id_scope_fk FOREIGN KEY (tenant_id, organization_id, unit_version_id)
  REFERENCES public.competency_unit_versions (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_component_outcomes
  ADD CONSTRAINT competency_component_outcomes_rule_version_id_scope_fk FOREIGN KEY (tenant_id, organization_id, rule_version_id)
  REFERENCES public.competency_rule_versions (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_component_outcomes
  ADD CONSTRAINT competency_component_outcomes_accommodation_id_scope_fk FOREIGN KEY (tenant_id, organization_id, accommodation_id)
  REFERENCES public.competency_accommodations (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_outcome_invalidations
  ADD CONSTRAINT competency_outcome_invalidations_outcome_id_scope_fk FOREIGN KEY (tenant_id, organization_id, outcome_id)
  REFERENCES public.competency_component_outcomes (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_award_decisions
  ADD CONSTRAINT competency_award_decisions_rule_version_id_scope_fk FOREIGN KEY (tenant_id, organization_id, rule_version_id)
  REFERENCES public.competency_rule_versions (tenant_id, organization_id, id) ON DELETE RESTRICT;
ALTER TABLE public.competency_award_decisions
  ADD CONSTRAINT competency_award_decisions_supersedes_scope_fk FOREIGN KEY (tenant_id, organization_id, supersedes)
  REFERENCES public.competency_award_decisions (tenant_id, organization_id, id) ON DELETE RESTRICT;
-- A programme holds one version of a unit key; moving to a newer version is
-- an explicit transition (open question), never a second counted row.
ALTER TABLE public.programme_unit_references
  ADD CONSTRAINT programme_unit_references_unit_key UNIQUE (tenant_id, organization_id, program_id, unit_key);

ALTER TABLE public.competency_rule_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competency_unit_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programme_unit_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competency_assessor_qualifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competency_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competency_accommodations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competency_component_outcomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competency_outcome_invalidations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competency_award_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS competency_rule_versions_deny_direct ON public.competency_rule_versions;
CREATE POLICY competency_rule_versions_deny_direct ON public.competency_rule_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS competency_unit_versions_deny_direct ON public.competency_unit_versions;
CREATE POLICY competency_unit_versions_deny_direct ON public.competency_unit_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS programme_unit_references_deny_direct ON public.programme_unit_references;
CREATE POLICY programme_unit_references_deny_direct ON public.programme_unit_references
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS competency_assessor_qualifications_deny_direct ON public.competency_assessor_qualifications;
CREATE POLICY competency_assessor_qualifications_deny_direct ON public.competency_assessor_qualifications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS competency_attempts_deny_direct ON public.competency_attempts;
CREATE POLICY competency_attempts_deny_direct ON public.competency_attempts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS competency_accommodations_deny_direct ON public.competency_accommodations;
CREATE POLICY competency_accommodations_deny_direct ON public.competency_accommodations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS competency_component_outcomes_deny_direct ON public.competency_component_outcomes;
CREATE POLICY competency_component_outcomes_deny_direct ON public.competency_component_outcomes
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS competency_outcome_invalidations_deny_direct ON public.competency_outcome_invalidations;
CREATE POLICY competency_outcome_invalidations_deny_direct ON public.competency_outcome_invalidations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS competency_award_decisions_deny_direct ON public.competency_award_decisions;
CREATE POLICY competency_award_decisions_deny_direct ON public.competency_award_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Append-only: no UPDATE or DELETE for any API role, service_role included.
REVOKE ALL ON public.competency_rule_versions FROM anon, authenticated, service_role;
REVOKE ALL ON public.competency_unit_versions FROM anon, authenticated, service_role;
REVOKE ALL ON public.programme_unit_references FROM anon, authenticated, service_role;
REVOKE ALL ON public.competency_assessor_qualifications FROM anon, authenticated, service_role;
REVOKE ALL ON public.competency_attempts FROM anon, authenticated, service_role;
REVOKE ALL ON public.competency_accommodations FROM anon, authenticated, service_role;
REVOKE ALL ON public.competency_component_outcomes FROM anon, authenticated, service_role;
REVOKE ALL ON public.competency_outcome_invalidations FROM anon, authenticated, service_role;
REVOKE ALL ON public.competency_award_decisions FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.competency_rule_versions TO service_role;
GRANT SELECT, INSERT ON public.competency_unit_versions TO service_role;
GRANT SELECT, INSERT ON public.programme_unit_references TO service_role;
GRANT SELECT, INSERT ON public.competency_assessor_qualifications TO service_role;
GRANT SELECT, INSERT ON public.competency_attempts TO service_role;
GRANT SELECT, INSERT ON public.competency_accommodations TO service_role;
GRANT SELECT, INSERT ON public.competency_component_outcomes TO service_role;
GRANT SELECT, INSERT ON public.competency_outcome_invalidations TO service_role;
GRANT SELECT, INSERT ON public.competency_award_decisions TO service_role;
