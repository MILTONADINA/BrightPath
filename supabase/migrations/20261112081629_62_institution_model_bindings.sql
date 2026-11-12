-- Feature 62 (BPB-INSTITUTION-MODEL) round 2: one migration, three sections.
--   Section 1 FR-007 (BP-BLUEPRINT-0499-001): competency assessment -> exact
--             certification rule version binding.
--   Section 2 SC-003 / FR-004 (BP-BLUEPRINT-0496-001): single leaf type.
--   Section 3 FR-006 (BP-BLUEPRINT-0498-001): competency unit -> exact
--             accreditor vocabulary version binding.
-- No new table is created; RLS stays enabled on every touched table.

BEGIN;

-- ===========================================================================
-- Section 1: FR-007 certification rule binding
-- ===========================================================================
-- Feature 62 (BPB-INSTITUTION-MODEL) FR-007 (BP-BLUEPRINT-0499-001):
-- bind each competency assessment to the EXACT certification rule version of
-- its programme and record the decision that rule produced.
--
-- Before this migration the TVET progress summary counted
-- overall_result = 'competent' as a certification claim. That label was
-- computed in code as "competent when theory and practical are both
-- competent", which FR-007 retires: a certification claim may come only from a
-- selected regulator/programme certification rule version. An assessment with
-- no bound rule version therefore yields NO certification claim (deny by
-- default); there is no 'competent' fallback.
--
-- Expand-only. Every new column is nullable and NULL on every existing row, so
-- every check below holds for existing data. The rule binding is a same-scope
-- composite foreign key (tenant_id, certification_organization_id,
-- certification_rule_version_id) to certification_rule_versions, so a decision
-- can never name another tenant's or another leaf's rule. A trigger checks the
-- rule belongs to the assessment unit's own programme and makes a recorded
-- decision immutable (a re-assessment is a new attempt row).
--
-- RLS on competency_assessments stays enabled (20260404000002_close_rls_gaps);
-- no policy or grant is changed. The backend (service_role) is the only writer.
--
-- Reversible until contract: rollback drops the trigger, the function, the
-- indexes, the constraints and the eight columns; no existing column changes.


ALTER TABLE public.competency_assessments
  ADD COLUMN IF NOT EXISTS certification_organization_id UUID,
  ADD COLUMN IF NOT EXISTS certification_rule_version_id UUID,
  ADD COLUMN IF NOT EXISTS certification_outcome VARCHAR(32),
  ADD COLUMN IF NOT EXISTS certification_result_term TEXT,
  ADD COLUMN IF NOT EXISTS certification_missing_evidence JSONB,
  ADD COLUMN IF NOT EXISTS certification_decided_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS certification_decided_by UUID,
  ADD COLUMN IF NOT EXISTS certification_intent_id UUID;

ALTER TABLE public.competency_assessments
  ADD CONSTRAINT competency_assessments_certification_rule_fkey
    FOREIGN KEY (tenant_id, certification_organization_id, certification_rule_version_id)
    REFERENCES public.certification_rule_versions (tenant_id, organization_id, id)
    ON DELETE NO ACTION;

-- All-or-nothing binding: a decision exists exactly when a rule is bound.
ALTER TABLE public.competency_assessments
  ADD CONSTRAINT competency_assessments_certification_complete_check CHECK (
    (certification_rule_version_id IS NULL
      AND certification_organization_id IS NULL
      AND certification_outcome IS NULL
      AND certification_result_term IS NULL
      AND certification_missing_evidence IS NULL
      AND certification_decided_at IS NULL
      AND certification_decided_by IS NULL
      AND certification_intent_id IS NULL)
    OR
    (certification_rule_version_id IS NOT NULL
      AND certification_organization_id IS NOT NULL
      AND certification_outcome IS NOT NULL
      AND certification_missing_evidence IS NOT NULL
      AND jsonb_typeof(certification_missing_evidence) = 'array'
      AND certification_decided_at IS NOT NULL
      AND certification_decided_by IS NOT NULL
      AND certification_intent_id IS NOT NULL)
  );

-- The outcome vocabulary is the decision helper's, not a pass label. A result
-- term is present exactly for a decided award / non-award; evidence_missing
-- carries no term (FR-006: missing evidence is never a pass label).
ALTER TABLE public.competency_assessments
  ADD CONSTRAINT competency_assessments_certification_outcome_check CHECK (
    certification_outcome IS NULL
    OR (certification_outcome IN ('awarded', 'not_awarded')
        AND certification_result_term IS NOT NULL
        AND length(btrim(certification_result_term)) > 0)
    OR (certification_outcome = 'evidence_missing'
        AND certification_result_term IS NULL)
  );

CREATE UNIQUE INDEX IF NOT EXISTS competency_assessments_certification_intent_key
  ON public.competency_assessments (tenant_id, certification_organization_id, certification_intent_id)
  WHERE certification_intent_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_competency_assessments_certification_rule
  ON public.competency_assessments (tenant_id, certification_organization_id, certification_rule_version_id)
  WHERE certification_rule_version_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Integrity: the bound rule must be the certification rule of the assessed
-- unit's own programme in the same tenant and leaf, and a recorded decision
-- (with the theory/practical evidence it was decided from) is immutable.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.competency_assessments_certification_binding()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  unit_programme_id uuid;
  rule_programme_id uuid;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.certification_rule_version_id IS NOT NULL THEN
    IF NEW.certification_rule_version_id IS DISTINCT FROM OLD.certification_rule_version_id
       OR NEW.certification_organization_id IS DISTINCT FROM OLD.certification_organization_id
       OR NEW.certification_outcome IS DISTINCT FROM OLD.certification_outcome
       OR NEW.certification_result_term IS DISTINCT FROM OLD.certification_result_term
       OR NEW.certification_missing_evidence IS DISTINCT FROM OLD.certification_missing_evidence
       OR NEW.certification_decided_at IS DISTINCT FROM OLD.certification_decided_at
       OR NEW.certification_decided_by IS DISTINCT FROM OLD.certification_decided_by
       OR NEW.certification_intent_id IS DISTINCT FROM OLD.certification_intent_id
       OR NEW.theory_result IS DISTINCT FROM OLD.theory_result
       OR NEW.practical_result IS DISTINCT FROM OLD.practical_result
       OR NEW.unit_id IS DISTINCT FROM OLD.unit_id
       OR NEW.student_id IS DISTINCT FROM OLD.student_id
       OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id THEN
      RAISE EXCEPTION 'a recorded certification decision is immutable'
        USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.certification_rule_version_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT unit.program_id INTO unit_programme_id
  FROM public.competency_units unit
  WHERE unit.id = NEW.unit_id
    AND unit.tenant_id = NEW.tenant_id;

  SELECT rule.programme_id INTO rule_programme_id
  FROM public.certification_rule_versions rule
  WHERE rule.id = NEW.certification_rule_version_id
    AND rule.tenant_id = NEW.tenant_id
    AND rule.organization_id = NEW.certification_organization_id;

  IF unit_programme_id IS NULL
     OR rule_programme_id IS NULL
     OR unit_programme_id <> rule_programme_id THEN
    RAISE EXCEPTION 'certification rule is not the rule of the assessed programme'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS competency_assessments_certification_binding
  ON public.competency_assessments;
CREATE TRIGGER competency_assessments_certification_binding
  BEFORE INSERT OR UPDATE ON public.competency_assessments
  FOR EACH ROW EXECUTE FUNCTION public.competency_assessments_certification_binding();

REVOKE ALL ON FUNCTION public.competency_assessments_certification_binding()
  FROM PUBLIC, anon, authenticated;

-- RLS stays on (static statement; idempotent if already enabled).
ALTER TABLE public.competency_assessments ENABLE ROW LEVEL SECURITY;

COMMENT ON COLUMN public.competency_assessments.certification_rule_version_id IS
  'Feature 62 FR-007: the exact programme certification rule version (regulator + vocabulary + composition) this assessment was decided under. NULL = no certification claim.';
COMMENT ON COLUMN public.competency_assessments.certification_outcome IS
  'Feature 62 FR-007: awarded | not_awarded | evidence_missing, produced only by the bound rule version.';
COMMENT ON COLUMN public.competency_assessments.overall_result IS
  'Legacy assessor label. NOT a certification claim (feature 62 FR-007); certification comes only from certification_outcome under certification_rule_version_id.';

-- ===========================================================================
-- Section 2: SC-003 single leaf type
-- ===========================================================================
-- Feature 62 (BPB-INSTITUTION-MODEL) SC-003 / FR-004 (BP-BLUEPRINT-0496-001):
-- every operational institution is exactly one organizations row of type
-- 'school' (the ADR-006 leaf) paired with exactly one same-tenant schools
-- profile, and no second leaf type can be created. University, college,
-- polytechnic and TVET are taxonomy DATA on the leaf
-- (institution_taxonomy_versions / schools.type), never an organizations.type.
--
-- What already holds (20260904210000_school_authorization_scope.sql):
--   * schools.organization_id NOT NULL with UNIQUE index
--     schools_organization_id_leaf_key (at most one profile per leaf);
--   * deferred constraint triggers enforce_organization_school_pair /
--     enforce_school_organization_pair (exactly one profile per non-group
--     organization, none on a group root).
-- The unique index is re-asserted below with IF NOT EXISTS (a no-op when it
-- exists) so this guarantee does not depend on migration order.
--
-- What this migration adds: organizations.type is a CLOSED set for new
-- writes: 'group' (an ADR-006 group root) or 'school' (the leaf).
--
-- Existing rows: organizations.type already holds historical values such as
-- 'secondary' or 'primary' written by earlier signup RPCs. A CHECK constraint,
-- even NOT VALID, is re-evaluated on EVERY later UPDATE of such a row (for
-- example a rename), which would break existing tenants. A BEFORE INSERT OR
-- UPDATE OF type trigger instead applies only to new rows and to a change of
-- the type value, so no existing row is rewritten or blocked; a legacy row may
-- still be normalised to 'school'. Converting legacy values is a separate,
-- reviewed backfill (open question recorded in the feature-62 notes).
--
-- The current standalone-signup RPC wrote organizations.type =
-- COALESCE(p_school_type, 'secondary'); it is redefined here (same signature,
-- grants and body) so the leaf is type 'school' and the institution kind stays
-- on schools.type, otherwise the new trigger would refuse every signup.
--
-- No table is created; RLS on organizations and schools is unchanged.
-- Reversible: drop the trigger and function, and restore the previous RPC body.


CREATE UNIQUE INDEX IF NOT EXISTS schools_organization_id_leaf_key
  ON public.schools (organization_id);

CREATE OR REPLACE FUNCTION public.assert_organization_leaf_type()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.type IS NOT DISTINCT FROM OLD.type THEN
    RETURN NEW;
  END IF;
  IF NEW.type IS NULL OR NEW.type NOT IN ('group', 'school') THEN
    RAISE EXCEPTION
      'organizations.type must be group or school; institution kind is leaf taxonomy data'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_organization_leaf_type
  ON public.organizations;
CREATE TRIGGER enforce_organization_leaf_type
BEFORE INSERT OR UPDATE OF type ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.assert_organization_leaf_type();

REVOKE ALL ON FUNCTION public.assert_organization_leaf_type()
  FROM PUBLIC, anon, authenticated;

-- Standalone signup: the leaf is type 'school'; p_school_type is profile data.
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_user_id uuid,
  p_school_name text,
  p_country_code text,
  p_currency text,
  p_school_type text,
  p_full_name text,
  p_email text
)
RETURNS TABLE(tenant_id uuid, organization_id uuid, message text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id uuid;
  v_org_id uuid;
  v_slug text;
BEGIN
  IF p_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Cannot create tenant for another user';
  END IF;
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::uuid, NULL::uuid, 'User ID is required'::text;
    RETURN;
  END IF;

  v_slug := lower(regexp_replace(p_school_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  INSERT INTO public.tenants (
    name, type, slug, country_code, currency, status, timezone
  ) VALUES (
    p_school_name, 'school', v_slug, p_country_code, p_currency,
    'active', 'Africa/Nairobi'
  ) RETURNING id INTO v_tenant_id;

  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, 'school', true)
  RETURNING id INTO v_org_id;

  INSERT INTO public.schools (
    tenant_id, organization_id, name, type, country, is_active
  ) VALUES (
    v_tenant_id, v_org_id, p_school_name,
    COALESCE(p_school_type, 'secondary'), p_country_code, true
  );

  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email = COALESCE(EXCLUDED.email, public.profiles.email);

  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, role)
    VALUES (p_user_id, v_tenant_id, 'admin');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.initialize_tenant_for_signup(
  uuid, text, text, text, text, text, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(
  uuid, text, text, text, text, text, text
) TO service_role;

-- ===========================================================================
-- Section 3: FR-006 competency unit vocabulary binding
-- ===========================================================================
-- Feature 62 FR-006 (BP-BLUEPRINT-0498-001), group g4-d4-portal-existing-pages.
-- Binds a TVET competency unit to ONE exact accreditor vocabulary version so the
-- Competency Units page can show the version each unit belongs to. Nullable:
-- an unbound legacy unit stays unbound (never defaulted to any accreditor).
-- competency_units already has RLS enabled; this migration adds columns only,
-- no new table, so no new policy is required. Composite same-scope FK to the
-- vocabulary scope key (tenant_id, organization_id, id). The service must also
-- check that the vocabulary organization_id equals the unit programme's
-- programs.organization_id (leaf pairing) before writing.


ALTER TABLE public.competency_units
  ADD COLUMN accreditor_vocabulary_organization_id uuid NULL,
  ADD COLUMN accreditor_vocabulary_version_id uuid NULL;

ALTER TABLE public.competency_units
  ADD CONSTRAINT competency_units_vocabulary_pair_chk CHECK (
    (accreditor_vocabulary_organization_id IS NULL AND accreditor_vocabulary_version_id IS NULL)
    OR (accreditor_vocabulary_organization_id IS NOT NULL AND accreditor_vocabulary_version_id IS NOT NULL)
  );

ALTER TABLE public.competency_units
  ADD CONSTRAINT competency_units_vocabulary_version_fkey
  FOREIGN KEY (tenant_id, accreditor_vocabulary_organization_id, accreditor_vocabulary_version_id)
  REFERENCES public.accreditor_vocabulary_versions (tenant_id, organization_id, id)
  ON DELETE RESTRICT ON UPDATE NO ACTION;

CREATE INDEX idx_competency_units_vocabulary_version
  ON public.competency_units (tenant_id, accreditor_vocabulary_organization_id, accreditor_vocabulary_version_id);

COMMIT;
