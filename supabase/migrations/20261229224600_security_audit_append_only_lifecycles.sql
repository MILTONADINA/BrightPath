-- J130 / J140: additive authority/evidence history only; no legacy row rewrite.
-- security_round_assignment_revocations: tenant/school transactional history.
-- operation_evidence_publications: tenant/school collector provenance for the
-- existing OPERATION_EVIDENCE control-plane links (opaque references only).
-- Forward recovery: additive. To withdraw the feature, stop its writers and
-- keep both tables: their rows are append-only history and are not dropped. A
-- defect is corrected by a later migration, never by editing this one.
BEGIN;

CREATE TABLE public.security_round_assignment_revocations (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  assignment_id uuid NOT NULL UNIQUE REFERENCES public.security_round_assignments(id),
  revoked_by uuid NOT NULL,
  effective_at timestamptz(6) NOT NULL,
  reason_reference varchar(160) NOT NULL,
  evidence_reference varchar(160) NOT NULL,
  request_digest varchar(64) NOT NULL
);
CREATE INDEX idx_round_assignment_revocations_scope ON public.security_round_assignment_revocations (tenant_id, organization_id, assignment_id);
ALTER TABLE public.security_round_assignment_revocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.security_round_assignment_revocations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.security_round_assignment_revocations TO service_role;

CREATE TABLE public.operation_evidence_publications (
  id uuid PRIMARY KEY REFERENCES public.operation_evidence_links(id),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  collector_id uuid NOT NULL,
  producer_id uuid NOT NULL CHECK (producer_id <> collector_id),
  supersedes_id uuid UNIQUE REFERENCES public.operation_evidence_publications(id),
  result varchar(10) NOT NULL CHECK (result IN ('passed', 'failed', 'invalid')),
  reason_reference varchar(160) NOT NULL,
  provenance_reference varchar(160) NOT NULL,
  link_digest varchar(64) NOT NULL,
  effective_from timestamptz(6) NOT NULL,
  effective_to timestamptz(6) NOT NULL CHECK (effective_to > effective_from),
  request_digest varchar(64) NOT NULL
);
CREATE INDEX idx_operation_evidence_publications_scope ON public.operation_evidence_publications (tenant_id, organization_id);
ALTER TABLE public.operation_evidence_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_evidence_publications FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.operation_evidence_publications TO service_role;

CREATE FUNCTION public.security_audit_lifecycle_append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'security/audit lifecycle history is append only' USING ERRCODE = '42501';
END;
$$;
CREATE TRIGGER round_revocation_append_only BEFORE UPDATE OR DELETE ON public.security_round_assignment_revocations
FOR EACH ROW EXECUTE FUNCTION public.security_audit_lifecycle_append_only();
CREATE TRIGGER round_revocation_no_truncate BEFORE TRUNCATE ON public.security_round_assignment_revocations
FOR EACH STATEMENT EXECUTE FUNCTION public.security_audit_lifecycle_append_only();
CREATE TRIGGER evidence_publication_append_only BEFORE UPDATE OR DELETE ON public.operation_evidence_publications
FOR EACH ROW EXECUTE FUNCTION public.security_audit_lifecycle_append_only();
CREATE TRIGGER evidence_publication_no_truncate BEFORE TRUNCATE ON public.operation_evidence_publications
FOR EACH STATEMENT EXECUTE FUNCTION public.security_audit_lifecycle_append_only();

COMMIT;
