-- Feature 49 FR-018 (BP-BLUEPRINT-0730-001): the governed lifecycle of
-- international wire prerequisites. Drafts and publications reuse the two
-- append-only evidence history tables under the family WIRE_PREREQUISITE; a
-- publication writes the one alumni_wire_prerequisites row it names.
--
-- Additive and non-activating: one nullable column, the family lists extended by
-- one value, the existing append-only guards placed on the prerequisite table
-- and no privilege for client roles on the three tables. No row is written,
-- rewritten or imported. A prerequisite row written before this migration stays
-- as it is and, naming no publication, is no longer read.
-- Consequence, as for every guarded table: a hard DELETE of a tenant or
-- organization that holds these rows fails; decommission is a status flip.
--
-- Forward recovery: a new migration that drops the two triggers, the three
-- columns and the payload and currency constraints, and restores the shorter
-- family lists after removing the WIRE_PREREQUISITE history; export that history
-- first if it must be kept.
BEGIN;

ALTER TABLE public.alumni_evidence_submissions
  ADD COLUMN IF NOT EXISTS payload jsonb;
-- The currency of a wire prerequisite is typed, never a JSON key (feature 14
-- FR-008).
ALTER TABLE public.alumni_evidence_submissions
  ADD COLUMN IF NOT EXISTS currency char(3) CHECK (currency ~ '^[A-Z]{3}$');
ALTER TABLE public.alumni_evidence_publications
  ADD COLUMN IF NOT EXISTS currency char(3) CHECK (currency ~ '^[A-Z]{3}$');

ALTER TABLE public.alumni_evidence_submissions
  DROP CONSTRAINT IF EXISTS alumni_evidence_submissions_family_check;
ALTER TABLE public.alumni_evidence_submissions
  ADD CONSTRAINT alumni_evidence_submissions_family_check
  CHECK (family IN ('METRIC_VALUES', 'GEOGRAPHY', 'JOURNEY', 'WIRE_PREREQUISITE'));
ALTER TABLE public.alumni_evidence_submissions
  DROP CONSTRAINT IF EXISTS alumni_evidence_submissions_payload_check;
ALTER TABLE public.alumni_evidence_submissions
  ADD CONSTRAINT alumni_evidence_submissions_payload_check
  CHECK ((family = 'WIRE_PREREQUISITE') = (payload IS NOT NULL)
    AND (family = 'WIRE_PREREQUISITE') = (currency IS NOT NULL)
    AND NOT coalesce(payload ? 'currency', false));

ALTER TABLE public.alumni_evidence_publications
  DROP CONSTRAINT IF EXISTS alumni_evidence_publications_family_check;
ALTER TABLE public.alumni_evidence_publications
  ADD CONSTRAINT alumni_evidence_publications_family_check
  CHECK (family IN ('METRIC_VALUES', 'GEOGRAPHY', 'JOURNEY', 'WIRE_PREREQUISITE'));
ALTER TABLE public.alumni_evidence_publications
  DROP CONSTRAINT IF EXISTS alumni_evidence_publications_currency_check_typed;
ALTER TABLE public.alumni_evidence_publications
  ADD CONSTRAINT alumni_evidence_publications_currency_check_typed
  CHECK ((family = 'WIRE_PREREQUISITE') = (currency IS NOT NULL)
    AND NOT coalesce(projection ? 'currency', false));

DROP TRIGGER IF EXISTS alumni_wire_prerequisites_append_only ON public.alumni_wire_prerequisites;
CREATE TRIGGER alumni_wire_prerequisites_append_only
  BEFORE UPDATE OR DELETE ON public.alumni_wire_prerequisites
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS alumni_wire_prerequisites_no_truncate ON public.alumni_wire_prerequisites;
CREATE TRIGGER alumni_wire_prerequisites_no_truncate
  BEFORE TRUNCATE ON public.alumni_wire_prerequisites
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

REVOKE ALL ON public.alumni_wire_prerequisites FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.alumni_evidence_submissions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.alumni_evidence_publications FROM PUBLIC, anon, authenticated;

COMMIT;
