-- FR-025-AC11. A terminal intent survives removal of the department and draft.
-- Forward recovery: retain the receipts to prevent resurrection.
BEGIN;
CREATE TABLE public.university_course_discards (
  tenant_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  author_id uuid NOT NULL,
  intent_digest text NOT NULL,
  discarded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, intent_id),
  FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX university_course_discards_school_idx
  ON public.university_course_discards (tenant_id, organization_id);
ALTER TABLE public.university_course_discards ENABLE ROW LEVEL SECURITY;
CREATE POLICY university_course_discards_deny_direct ON public.university_course_discards
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.university_course_discards FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.university_course_discards TO service_role;
COMMIT;
