-- Feature 66 (BPB-LMS-CONTENT): US-66.1..5, FR-001..FR-009.
--
-- Expand step only (spec "Rollout, Migration & Feature Flags"):
--   * course_materials gains source_kind / category / description_locale /
--     uploader_assignment_version / publication_state / publication_version_no.
--     The exactly-one-anchor, exactly-one-source and type-to-source CHECKs apply to
--     every row that carries a source_kind. Legacy rows keep source_kind NULL (they
--     are the "legacy violations" list: SELECT ... WHERE source_kind IS NULL) and are
--     never auto-repaired; the constraints are therefore valid for the whole table.
--   * lms_content_policies: school-signed, versioned, NO default (LB-07 / O-66-1).
--   * lms_capability_profile: projection of the admitted release profile (ADR-007).
--   * lms_external_resource_registry: profile-approved destinations (empty = refuse all).
--   * lms_material_publication_versions: immutable draft/reviewed/published/withdrawn.
--   * lms_material_guardian_grants: dormant guardian publication grants (denied in release 1).
--   * four protected partitions: answer key, accommodation, research, moderation.
-- Every new table: tenant_id + leaf organization_id, RLS enabled, direct client access
-- denied (NestJS service_role is the only writer).
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS classes_tenant_org_id_key
  ON public.classes (tenant_id, organization_id, id);

-- ---------------------------------------------------------------------------
-- course_materials (extend)
-- ---------------------------------------------------------------------------

ALTER TABLE public.course_materials
  ADD COLUMN IF NOT EXISTS source_kind text,
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS description_locale text,
  ADD COLUMN IF NOT EXISTS uploader_assignment_version text,
  ADD COLUMN IF NOT EXISTS publication_state text NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS publication_version_no integer NOT NULL DEFAULT 0;

ALTER TABLE public.course_materials
  ADD CONSTRAINT course_materials_publication_state_chk
  CHECK (publication_state IN ('draft', 'reviewed', 'published', 'withdrawn'));

-- FR-005: exactly one scoped anchor - a course reference XOR the class-plus-subject
-- composite. Applies to every row that carries a source_kind (all non-legacy rows).
ALTER TABLE public.course_materials
  ADD CONSTRAINT course_materials_anchor_exactly_one_chk
  CHECK (
    source_kind IS NULL
    OR (course_id IS NOT NULL AND class_id IS NULL AND subject_id IS NULL)
    OR (course_id IS NULL AND class_id IS NOT NULL AND subject_id IS NOT NULL)
  );

-- FR-008: exactly one source, and the source kind must match the populated column.
ALTER TABLE public.course_materials
  ADD CONSTRAINT course_materials_source_exactly_one_chk
  CHECK (
    source_kind IS NULL
    OR (source_kind = 'object' AND file_url IS NOT NULL AND external_url IS NULL)
    OR (source_kind = 'external' AND external_url IS NOT NULL AND file_url IS NULL)
  );

-- FR-008: type-to-source compatibility (a link is never an object, an image never a link).
ALTER TABLE public.course_materials
  ADD CONSTRAINT course_materials_type_source_chk
  CHECK (
    source_kind IS NULL
    OR (source_kind = 'object' AND material_type IN ('document', 'video', 'audio', 'image', 'other'))
    OR (source_kind = 'external' AND material_type IN ('link', 'video', 'audio', 'document', 'other'))
  );

-- FR-005: class and material share one school (composite same-scope key). NOT VALID:
-- enforced for every new or changed row; legacy mismatches are listed, never auto-repaired.
ALTER TABLE public.course_materials
  ADD CONSTRAINT course_materials_class_scope_fk
  FOREIGN KEY (tenant_id, organization_id, class_id)
  REFERENCES public.classes (tenant_id, organization_id, id) ON DELETE CASCADE NOT VALID;

ALTER TABLE public.course_materials
  ADD CONSTRAINT course_materials_scope_key UNIQUE (tenant_id, organization_id, id);

CREATE OR REPLACE FUNCTION public.bp_lms_material_source_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.source_kind IS NOT NULL AND NEW.source_kind IS NULL THEN
    RAISE EXCEPTION 'lms.material_source_kind_required' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS course_materials_source_guard ON public.course_materials;
CREATE TRIGGER course_materials_source_guard
  BEFORE UPDATE ON public.course_materials
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_material_source_guard();

-- Append-only guard shared by the immutable LMS record tables.
CREATE OR REPLACE FUNCTION public.bp_lms_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'lms.append_only' USING ERRCODE = 'check_violation';
END;
$$;

-- ---------------------------------------------------------------------------
-- lms_content_policies: school-signed value, versioned, no default row (LB-07).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.lms_content_policies (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   uuid NOT NULL,
  organization_id             uuid NOT NULL,
  version_no                  integer NOT NULL CHECK (version_no >= 1),
  categories                  text[] NOT NULL CHECK (cardinality(categories) > 0),
  locales                     text[] NOT NULL CHECK (cardinality(locales) > 0),
  description_min_chars       integer NOT NULL CHECK (description_min_chars >= 0),
  description_max_chars       integer NOT NULL CHECK (description_max_chars BETWEEN 1 AND 10000),
  review_separation_required  boolean NOT NULL,
  signed_by                   uuid NOT NULL,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_content_policies_bounds_chk CHECK (description_min_chars <= description_max_chars),
  CONSTRAINT lms_content_policies_version_key UNIQUE (tenant_id, organization_id, version_no),
  CONSTRAINT lms_content_policies_scope_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.lms_content_policies ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS lms_content_policies_append_only ON public.lms_content_policies;
CREATE TRIGGER lms_content_policies_append_only
  BEFORE UPDATE OR DELETE ON public.lms_content_policies
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_append_only_guard();

DROP POLICY IF EXISTS lms_content_policies_deny_direct ON public.lms_content_policies;
CREATE POLICY lms_content_policies_deny_direct ON public.lms_content_policies
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- lms_capability_profile: projection of the signed release profile (ADR-007).
-- No row means disabled. Institution taxonomy never appears here.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.lms_capability_profile (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL,
  organization_id          uuid NOT NULL,
  capability               text NOT NULL
    CHECK (capability IN ('materials', 'assessment', 'discussion', 'analytics', 'provider', 'offline')),
  outcome_id               text NOT NULL CHECK (btrim(outcome_id) <> ''),
  release_profile_version  text NOT NULL CHECK (btrim(release_profile_version) <> ''),
  enabled                  boolean NOT NULL,
  guardian_reads_enabled   boolean NOT NULL DEFAULT false,
  recorded_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_capability_profile_key UNIQUE (tenant_id, organization_id, capability),
  CONSTRAINT lms_capability_profile_scope_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.lms_capability_profile ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lms_capability_profile_deny_direct ON public.lms_capability_profile;
CREATE POLICY lms_capability_profile_deny_direct ON public.lms_capability_profile
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- lms_external_resource_registry: profile-approved destinations (empty = refuse all).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.lms_external_resource_registry (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL,
  organization_id          uuid NOT NULL,
  host                     text NOT NULL CHECK (host = lower(host) AND btrim(host) <> ''),
  allow_subdomains         boolean NOT NULL DEFAULT false,
  path_prefix              text NOT NULL DEFAULT '/' CHECK (left(path_prefix, 1) = '/'),
  redirect_policy          text NOT NULL CHECK (redirect_policy IN ('none', 'approved_only')),
  tracking_params_allowed  boolean NOT NULL DEFAULT false,
  age_safety_status        text NOT NULL CHECK (age_safety_status IN ('approved', 'unreviewed', 'refused')),
  accessibility_status     text NOT NULL CHECK (accessibility_status IN ('approved', 'unreviewed', 'refused')),
  link_status              text NOT NULL CHECK (link_status IN ('available', 'unavailable')),
  link_checked_at          timestamptz,
  alternative_url          text CHECK (alternative_url IS NULL OR alternative_url LIKE 'https://%'),
  release_profile_version  text NOT NULL CHECK (btrim(release_profile_version) <> ''),
  CONSTRAINT lms_external_resource_registry_key UNIQUE (tenant_id, organization_id, host, path_prefix),
  CONSTRAINT lms_external_resource_registry_scope_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.lms_external_resource_registry ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lms_external_resource_registry_deny_direct ON public.lms_external_resource_registry;
CREATE POLICY lms_external_resource_registry_deny_direct ON public.lms_external_resource_registry
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- lms_material_publication_versions: immutable transitions. The material row may be
-- removed (a never-published draft) while its history stays: no FK to course_materials.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.lms_material_publication_versions (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL,
  organization_id           uuid NOT NULL,
  material_id               uuid NOT NULL,
  version_no                integer NOT NULL CHECK (version_no >= 1),
  base_version_no           integer NOT NULL CHECK (base_version_no >= 0),
  state                     text NOT NULL CHECK (state IN ('draft', 'reviewed', 'published', 'withdrawn')),
  actor_id                  uuid NOT NULL,
  actor_authority_version   text NOT NULL CHECK (btrim(actor_authority_version) <> ''),
  audience_rule_version     integer NOT NULL CHECK (audience_rule_version >= 1),
  audience_anchor           jsonb NOT NULL,
  reason                    text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  intent_id                 uuid NOT NULL,
  created_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_material_publication_versions_version_key UNIQUE (material_id, version_no),
  CONSTRAINT lms_material_publication_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_material_publication_versions_scope_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.lms_material_publication_versions ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS lms_material_publication_versions_append_only ON public.lms_material_publication_versions;
CREATE TRIGGER lms_material_publication_versions_append_only
  BEFORE UPDATE OR DELETE ON public.lms_material_publication_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_append_only_guard();

DROP TRIGGER IF EXISTS lms_material_publication_versions_no_truncate ON public.lms_material_publication_versions;
CREATE TRIGGER lms_material_publication_versions_no_truncate
  BEFORE TRUNCATE ON public.lms_material_publication_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();

REVOKE UPDATE, DELETE, TRUNCATE ON public.lms_material_publication_versions FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS lms_material_publication_versions_deny_direct ON public.lms_material_publication_versions;
CREATE POLICY lms_material_publication_versions_deny_direct ON public.lms_material_publication_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Backfill (spec step 3): one published version per currently visible material so no
-- audience changes silently. Drafts keep version_no 0 (never reviewed or published).
INSERT INTO public.lms_material_publication_versions
  (tenant_id, organization_id, material_id, version_no, base_version_no, state, actor_id,
   actor_authority_version, audience_rule_version, audience_anchor, reason, intent_id)
SELECT m.tenant_id, m.organization_id, m.id, 1, 0, 'published', m.uploaded_by,
       'legacy-backfill', 1,
       jsonb_build_object('course_id', m.course_id, 'class_id', m.class_id, 'subject_id', m.subject_id),
       'legacy visibility backfill', gen_random_uuid()
FROM public.course_materials m
WHERE m.visibility IN ('students_only', 'public');

UPDATE public.course_materials
   SET publication_state = 'published', publication_version_no = 1
 WHERE visibility IN ('students_only', 'public');

-- ---------------------------------------------------------------------------
-- lms_material_guardian_grants: dormant in release 1 (LB-04 / LB-08 / O-66-1).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.lms_material_guardian_grants (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL,
  material_id      uuid NOT NULL,
  student_id       uuid NOT NULL,
  guardian_user_id uuid NOT NULL,
  purpose          text NOT NULL CHECK (btrim(purpose) <> ''),
  projection       text NOT NULL CHECK (projection IN ('summary', 'content')),
  release_profile_version text NOT NULL CHECK (btrim(release_profile_version) <> ''),
  granted_by       uuid NOT NULL,
  granted_at       timestamptz NOT NULL DEFAULT now(),
  revoked_at       timestamptz,
  revoked_by       uuid,
  CONSTRAINT lms_material_guardian_grants_scope_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT lms_material_guardian_grants_revocation_chk
    CHECK ((revoked_at IS NULL) = (revoked_by IS NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS lms_material_guardian_grants_live_key
  ON public.lms_material_guardian_grants (tenant_id, material_id, student_id, guardian_user_id, purpose)
  WHERE revoked_at IS NULL;

ALTER TABLE public.lms_material_guardian_grants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lms_material_guardian_grants_deny_direct ON public.lms_material_guardian_grants;
CREATE POLICY lms_material_guardian_grants_deny_direct ON public.lms_material_guardian_grants
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- Protected partitions (FR-004): answer keys, accommodations, research data and
-- moderation evidence never sit in a material row. Ordinary rows hold the opaque
-- owner id only; each partition has its own table, RLS and operation provenance.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.lms_answer_key_partitions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL,
  owner_ref        uuid NOT NULL,
  operation_id     text NOT NULL CHECK (btrim(operation_id) <> ''),
  version_no       integer NOT NULL CHECK (version_no >= 1),
  payload          jsonb NOT NULL,
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_answer_key_partitions_version_key UNIQUE (tenant_id, owner_ref, version_no),
  CONSTRAINT lms_answer_key_partitions_scope_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.lms_answer_key_partitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lms_answer_key_partitions_deny_direct ON public.lms_answer_key_partitions;
CREATE POLICY lms_answer_key_partitions_deny_direct ON public.lms_answer_key_partitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.lms_accommodation_partitions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL,
  owner_ref        uuid NOT NULL,
  operation_id     text NOT NULL CHECK (btrim(operation_id) <> ''),
  version_no       integer NOT NULL CHECK (version_no >= 1),
  payload          jsonb NOT NULL,
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_accommodation_partitions_version_key UNIQUE (tenant_id, owner_ref, version_no),
  CONSTRAINT lms_accommodation_partitions_scope_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.lms_accommodation_partitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lms_accommodation_partitions_deny_direct ON public.lms_accommodation_partitions;
CREATE POLICY lms_accommodation_partitions_deny_direct ON public.lms_accommodation_partitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.lms_research_partitions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL,
  owner_ref        uuid NOT NULL,
  operation_id     text NOT NULL CHECK (btrim(operation_id) <> ''),
  version_no       integer NOT NULL CHECK (version_no >= 1),
  payload          jsonb NOT NULL,
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_research_partitions_version_key UNIQUE (tenant_id, owner_ref, version_no),
  CONSTRAINT lms_research_partitions_scope_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.lms_research_partitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lms_research_partitions_deny_direct ON public.lms_research_partitions;
CREATE POLICY lms_research_partitions_deny_direct ON public.lms_research_partitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.lms_moderation_partitions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL,
  owner_ref        uuid NOT NULL,
  operation_id     text NOT NULL CHECK (btrim(operation_id) <> ''),
  version_no       integer NOT NULL CHECK (version_no >= 1),
  payload          jsonb NOT NULL,
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_moderation_partitions_version_key UNIQUE (tenant_id, owner_ref, version_no),
  CONSTRAINT lms_moderation_partitions_scope_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE
);

ALTER TABLE public.lms_moderation_partitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lms_moderation_partitions_deny_direct ON public.lms_moderation_partitions;
CREATE POLICY lms_moderation_partitions_deny_direct ON public.lms_moderation_partitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
