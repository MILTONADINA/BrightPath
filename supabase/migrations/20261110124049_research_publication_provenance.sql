-- BPB-RESEARCH-SUPERVISION FR-017 / US-77.10 - publication provenance.
--
-- Expand-only. An external publication record is an optional capability kept
-- apart from academic status. Provenance defaults to UNVERIFIED; a verified label
-- is allowed only with the name of the configured source that confirmed it. A
-- public disclosure is recorded only when its own public_disclosure grant was in
-- force when the record was written. BrightPath never claims to have published or
-- validated the work: the label is stored with the record.
--
-- Scope: tenant_id and the ADR-006 leaf organization_id with composite same-tenant
-- school foreign keys. RLS on; anon/authenticated revoked.

BEGIN;

CREATE TABLE public.research_publication_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  identifier_kind TEXT NOT NULL,
  identifier_value TEXT NOT NULL,
  contributor_roles TEXT[] NOT NULL DEFAULT '{}',
  venue TEXT NOT NULL,
  provenance_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
  verified_source TEXT,
  public_disclosure BOOLEAN NOT NULL DEFAULT false,
  recorded_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_publication_records_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_publication_records_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_publication_records_kind_check
    CHECK (identifier_kind IN ('doi', 'citation')),
  CONSTRAINT research_publication_records_doi_check
    CHECK (identifier_kind <> 'doi' OR identifier_value ~ '^10\.[0-9]{4,9}/\S+$'),
  CONSTRAINT research_publication_records_provenance_check
    CHECK (provenance_status IN ('UNVERIFIED', 'VERIFIED_BY_CONFIGURED_SOURCE')),
  CONSTRAINT research_publication_records_verified_check
    CHECK (
      (provenance_status = 'UNVERIFIED' AND verified_source IS NULL)
      OR (provenance_status = 'VERIFIED_BY_CONFIGURED_SOURCE'
          AND verified_source IS NOT NULL AND btrim(verified_source) <> '')
    ),
  CONSTRAINT research_publication_records_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX research_publication_records_project_idx
  ON public.research_publication_records (tenant_id, project_id, created_at DESC);

ALTER TABLE public.research_publication_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_publication_records FROM anon, authenticated;

COMMIT;
