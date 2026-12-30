-- J160 and J162 (feature 91 FR-005, FR-021; feature 14 FR-008): ids, dates and
-- digests that code branches or filters on leave JSON for typed columns, and an
-- invalidation review gets its own link table instead of a filter inside
-- audit_logs.changes. A row that cannot be typed stops the whole migration:
-- nothing is null-filled. Audit rows are read and never rewritten; a review
-- recorded before this migration has no link row.
-- Forward recovery: reversal is a new migration that puts the values back into
-- competency_rule_versions.definition from these columns, then drops the added
-- columns, constraints and the link table. Export the link rows first.
BEGIN;
ALTER TABLE public.competency_rule_versions
  ADD COLUMN certification_rule_version_id uuid,
  ADD COLUMN author_id uuid,
  ADD COLUMN effective_from timestamptz,
  ADD COLUMN effective_until timestamptz,
  ADD COLUMN publication_digest varchar(64),
  ADD COLUMN supersedes uuid;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.competency_rule_versions r
    WHERE (r.definition ? 'publication' OR r.definition ? 'publication_digest')
      AND (jsonb_typeof(r.definition->'publication') IS DISTINCT FROM 'object'
        OR r.definition->>'publication_digest' IS NULL
        OR length(r.definition->>'publication_digest') <> 64
        OR r.definition->'publication'->>'certification_rule_version_id' IS NULL
        OR r.definition->'publication'->>'author_id' IS NULL
        OR r.definition->'publication'->>'effective_from' IS NULL
        OR NOT (r.definition->'publication') ? 'effective_until'
        OR NOT (r.definition->'publication') ? 'supersedes'
        OR (r.definition->'publication'->>'approved_by') IS DISTINCT FROM r.approved_by::text)
  ) THEN
    RAISE EXCEPTION 'a published competency rule cannot be typed';
  END IF;
END;
$$;

-- The casts refuse an unreadable id or instant; the constraints below refuse a
-- source, author or superseded version that does not exist in this school.
UPDATE public.competency_rule_versions SET
  certification_rule_version_id = (definition->'publication'->>'certification_rule_version_id')::uuid,
  author_id = (definition->'publication'->>'author_id')::uuid,
  effective_from = (definition->'publication'->>'effective_from')::timestamptz,
  effective_until = (definition->'publication'->>'effective_until')::timestamptz,
  publication_digest = definition->>'publication_digest',
  supersedes = (definition->'publication'->>'supersedes')::uuid,
  definition = jsonb_set(definition - 'publication_digest', '{publication}',
    (definition->'publication') - ARRAY['certification_rule_version_id', 'author_id',
      'approved_by', 'effective_from', 'effective_until', 'supersedes'])
WHERE definition ? 'publication_digest';

ALTER TABLE public.competency_rule_versions
  ADD CONSTRAINT competency_rule_versions_publication_whole CHECK (
    num_nonnulls(certification_rule_version_id, author_id, effective_from, publication_digest) IN (0, 4)
    AND (publication_digest IS NOT NULL OR (effective_until IS NULL AND supersedes IS NULL))),
  ADD CONSTRAINT competency_rule_versions_publication_window CHECK (effective_until > effective_from),
  ADD CONSTRAINT competency_rule_versions_publication_digest CHECK (length(publication_digest) = 64),
  ADD CONSTRAINT competency_rule_versions_definition_untyped CHECK (
    NOT definition ? 'publication_digest'
    AND NOT coalesce((definition->'publication') ?| ARRAY['certification_rule_version_id', 'author_id',
      'approved_by', 'effective_from', 'effective_until', 'supersedes'], false)),
  ADD CONSTRAINT competency_rule_versions_certification_fk
    FOREIGN KEY (tenant_id, organization_id, certification_rule_version_id)
    REFERENCES public.certification_rule_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  ADD CONSTRAINT competency_rule_versions_author_fk
    FOREIGN KEY (author_id) REFERENCES public.users (id) ON DELETE RESTRICT,
  ADD CONSTRAINT competency_rule_versions_supersedes_fk
    FOREIGN KEY (tenant_id, organization_id, supersedes)
    REFERENCES public.competency_rule_versions (tenant_id, organization_id, id) ON DELETE RESTRICT;

ALTER TABLE public.competency_outcome_invalidations ADD COLUMN request_digest varchar(64);
UPDATE public.competency_outcome_invalidations i SET request_digest = a.changes->'evidence'->>'request_digest'
FROM public.audit_logs a
WHERE a.tenant_id = i.tenant_id AND a.school_id = i.organization_id
  AND a.resource_id = i.id AND a.resource_type = 'competency_outcome_invalidations';
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.competency_outcome_invalidations
             WHERE request_digest IS NULL OR length(request_digest) <> 64) THEN
    RAISE EXCEPTION 'an invalidation has no request digest to type';
  END IF;
END;
$$;
ALTER TABLE public.competency_outcome_invalidations
  ALTER COLUMN request_digest SET NOT NULL,
  ADD CONSTRAINT competency_outcome_invalidations_digest CHECK (length(request_digest) = 64),
  ADD CONSTRAINT competency_outcome_invalidations_scope_key UNIQUE (tenant_id, organization_id, id);

CREATE TABLE public.competency_invalidation_reviews (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  invalidation_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL CHECK (length(request_digest) = 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competency_invalidation_reviews_tenant_fk
    FOREIGN KEY (tenant_id) REFERENCES public.tenants (id) ON DELETE RESTRICT,
  CONSTRAINT competency_invalidation_reviews_school_fk
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT competency_invalidation_reviews_invalidation_fk
    FOREIGN KEY (tenant_id, organization_id, invalidation_id)
    REFERENCES public.competency_outcome_invalidations (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX competency_invalidation_reviews_page
  ON public.competency_invalidation_reviews (tenant_id, organization_id, invalidation_id, id);
ALTER TABLE public.competency_invalidation_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.competency_invalidation_reviews FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.competency_invalidation_reviews TO service_role;
CREATE TRIGGER competency_invalidation_reviews_immutable
  BEFORE UPDATE OR DELETE ON public.competency_invalidation_reviews
  FOR EACH ROW EXECUTE FUNCTION public.tvet_producer_history_guard();
CREATE TRIGGER competency_invalidation_reviews_no_truncate
  BEFORE TRUNCATE ON public.competency_invalidation_reviews
  FOR EACH STATEMENT EXECUTE FUNCTION public.tvet_producer_history_guard();
CREATE POLICY competency_invalidation_reviews_no_client ON public.competency_invalidation_reviews
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
COMMIT;
