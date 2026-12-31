-- Feature 91 FR-023 (J059): accommodation requests, entered by one person and
-- approved by another. The reason is health data. Expand-only: a new tenant +
-- leaf-school table with RLS and a deny-direct policy, append-only for
-- service_role (SELECT, INSERT), and a nullable link on the accommodation
-- record. No existing row is changed.
-- Forward recovery: keep the table and the column; the change is expand-only.
-- To withdraw the feature, remove the routes and ship a later migration that
-- revokes INSERT from service_role. Stored requests are health records and are
-- not dropped here.
CREATE TABLE IF NOT EXISTS public.competency_accommodation_requests (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id        uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  unit_version_id   uuid NOT NULL,
  rule_version_id   uuid NOT NULL,
  accommodation_key varchar(100) NOT NULL CHECK (btrim(accommodation_key) <> ''),
  reason            varchar(2000) NOT NULL CHECK (btrim(reason) <> ''),
  requested_by      uuid NOT NULL,
  intent_id         uuid NOT NULL,
  request_digest    varchar(64) NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competency_accommodation_requests_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT competency_accommodation_requests_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT competency_accommodation_requests_unit_version_id_scope_fk
    FOREIGN KEY (tenant_id, organization_id, unit_version_id)
    REFERENCES public.competency_unit_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT competency_accommodation_requests_rule_version_id_scope_fk
    FOREIGN KEY (tenant_id, organization_id, rule_version_id)
    REFERENCES public.competency_rule_versions (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_competency_accommodation_requests_school
  ON public.competency_accommodation_requests (tenant_id, organization_id, id);

ALTER TABLE public.competency_accommodation_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS competency_accommodation_requests_deny_direct ON public.competency_accommodation_requests;
CREATE POLICY competency_accommodation_requests_deny_direct ON public.competency_accommodation_requests
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.competency_accommodation_requests FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.competency_accommodation_requests TO service_role;

ALTER TABLE public.competency_accommodations ADD COLUMN IF NOT EXISTS request_id uuid;
ALTER TABLE public.competency_accommodations
  ADD CONSTRAINT competency_accommodations_request UNIQUE (tenant_id, request_id);
ALTER TABLE public.competency_accommodations
  ADD CONSTRAINT competency_accommodations_request_id_scope_fk
  FOREIGN KEY (tenant_id, organization_id, request_id)
  REFERENCES public.competency_accommodation_requests (tenant_id, organization_id, id) ON DELETE RESTRICT;
