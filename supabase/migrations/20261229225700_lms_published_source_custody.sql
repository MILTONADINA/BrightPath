-- Feature 66 FR-009 custody clause (BP-BLUEPRINT-0633-001, 0632-001, 0631-001):
-- once a published publication version references a material, the database
-- refuses to rewrite its source or remove it. The discussion policy, completion
-- evidence and media representation records become append-only.
-- Additive only: functions and triggers. No row is rewritten, moved or deleted,
-- and no existing row is validated by a trigger.
-- A cascade from a tenant or school removal is still allowed (the parent row is
-- already gone when the cascaded delete arrives). How an erasure request meets
-- this custody is an open owner and counsel matter and is not decided here.
-- Restore path: a later migration drops these triggers and functions.

-- SECURITY DEFINER: the publication ledger and the parents are hidden by deny
-- policies from non-bypass roles; an invoker-rights check would see no
-- publication and let such a role through.
CREATE FUNCTION public.bp_lms_published_source_custody() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.id = OLD.id
       AND NEW.tenant_id = OLD.tenant_id
       AND NEW.organization_id = OLD.organization_id
       AND NEW.source_kind IS NOT DISTINCT FROM OLD.source_kind
       AND NEW.file_url IS NOT DISTINCT FROM OLD.file_url
       AND NEW.external_url IS NOT DISTINCT FROM OLD.external_url THEN
      RETURN NEW;
    END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id)
     OR NOT EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = OLD.organization_id) THEN
    RETURN OLD;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.lms_material_publication_versions v
    WHERE v.tenant_id = OLD.tenant_id
      AND v.organization_id = OLD.organization_id
      AND v.material_id = OLD.id
      AND v.state = 'published'
  ) THEN
    RAISE EXCEPTION 'lms.material_source_custody' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bp_lms_published_source_custody() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER course_materials_published_custody
  BEFORE UPDATE OR DELETE ON public.course_materials
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_published_source_custody();

CREATE FUNCTION public.bp_lms_published_source_no_truncate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.lms_material_publication_versions v WHERE v.state = 'published') THEN
    RAISE EXCEPTION 'lms.material_source_custody' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.bp_lms_published_source_no_truncate() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER course_materials_published_custody_no_truncate
  BEFORE TRUNCATE ON public.course_materials
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_published_source_no_truncate();

-- Records that are only ever appended. A tenant or school removal cascades.
CREATE FUNCTION public.bp_lms_record_custody() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id)
       OR NOT EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = OLD.organization_id) THEN
      RETURN OLD;
    END IF;
  END IF;
  RAISE EXCEPTION 'lms.append_only' USING ERRCODE = '23514';
END;
$$;
REVOKE ALL ON FUNCTION public.bp_lms_record_custody() FROM PUBLIC, anon, authenticated;

-- A representation also follows its material: a never-published draft can be
-- discarded with its representations (the material guard decides that).
CREATE FUNCTION public.bp_lms_media_record_custody() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF NOT EXISTS (SELECT 1 FROM public.course_materials m WHERE m.id = OLD.material_id)
       OR NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id)
       OR NOT EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = OLD.organization_id) THEN
      RETURN OLD;
    END IF;
  END IF;
  RAISE EXCEPTION 'lms.append_only' USING ERRCODE = '23514';
END;
$$;
REVOKE ALL ON FUNCTION public.bp_lms_media_record_custody() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER lms_discussion_policy_versions_append_only
  BEFORE UPDATE OR DELETE ON public.lms_discussion_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_record_custody();
CREATE TRIGGER lms_discussion_policy_versions_no_truncate
  BEFORE TRUNCATE ON public.lms_discussion_policy_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();

CREATE TRIGGER lms_completion_evidence_append_only
  BEFORE UPDATE OR DELETE ON public.lms_completion_evidence
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_record_custody();
CREATE TRIGGER lms_completion_evidence_no_truncate
  BEFORE TRUNCATE ON public.lms_completion_evidence
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();

CREATE TRIGGER lms_media_representations_append_only
  BEFORE UPDATE OR DELETE ON public.lms_media_representations
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_media_record_custody();
CREATE TRIGGER lms_media_representations_no_truncate
  BEFORE TRUNCATE ON public.lms_media_representations
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();
