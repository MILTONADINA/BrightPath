-- BPB-RESEARCH-SUPERVISION FR-011 / US-77.6 - idempotent thesis submission.
--
-- Expand-only. Adds:
--   research_thesis_submissions  append-only exact-bytes submission versions. The
--                                content digest identifies the bytes; identical bytes
--                                are one version (UNIQUE tenant, project, digest). A
--                                different digest is the next version. receipt_id is
--                                the version-bound receipt returned on create and replay.
--                                UNIQUE (tenant_id, intent_id) makes a replay of the
--                                same intent return the committed row.
--
-- Scope: tenant_id and the ADR-006 leaf organization_id on every table, with the
-- composite same-tenant school foreign key. RLS is enabled and anon/authenticated are
-- revoked; the backend (service_role) predicates tenant and school explicitly.

BEGIN;

CREATE TABLE public.research_thesis_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  content_digest TEXT NOT NULL,
  receipt_id TEXT NOT NULL,
  submitted_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_thesis_submissions_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_thesis_submissions_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_thesis_submissions_version_check CHECK (version >= 1),
  CONSTRAINT research_thesis_submissions_digest_check
    CHECK (content_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT research_thesis_submissions_intent_digest_check
    CHECK (intent_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT research_thesis_submissions_version_key
    UNIQUE (tenant_id, project_id, version),
  CONSTRAINT research_thesis_submissions_bytes_key
    UNIQUE (tenant_id, project_id, content_digest),
  CONSTRAINT research_thesis_submissions_intent_key
    UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.research_thesis_submissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_thesis_submissions FROM anon, authenticated;
CREATE POLICY research_thesis_submissions_deny_direct ON public.research_thesis_submissions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
